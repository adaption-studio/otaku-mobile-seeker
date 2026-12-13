import { parseJsonBody } from '@/services/api/json';
import { nativeVaultSecurity } from '@/services/security/nativeVaultSecurity';

const DAPP_SEALED_PERMISSIONS_KEY = 'dapp.sealed_permissions.v1';

const PERMISSION_TTL_MS = 30 * 24 * 60 * 60 * 1_000; // 30 days (aligned with MWA AuthIssuerConfig)

const MAX_STORED_ORIGINS = 100;

const DEFAULT_SOLANA_CHAINS = ['solana:mainnet', 'solana:devnet', 'solana:testnet'];

export type DappOriginPermission = {
  origin: string;
  hostname: string;
  allowedAccounts: string[];
  chains: string[];
  grantedAt: number;
  lastUsedAt: number;
  expiresAt: number;
};

type DappPermissionsMap = Record<string, DappOriginPermission>;

export interface DappPermissionsBackend {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
}

type GlobalWithRnRuntime = {
  RN$Bridgeless?: boolean;
  nativeCallSyncHook?: boolean;
};

let backendOverride: DappPermissionsBackend | null = null;

let defaultBackend: DappPermissionsBackend | null = null;

export function setDappPermissionsBackendForTests(override: DappPermissionsBackend | null): void {
  backendOverride = override;
}

function createMemoryBackend(): DappPermissionsBackend {
  const map = new Map<string, string>();

  return {
    getString: (k) => map.get(k),
    set: (k, v) => {
      map.set(k, v);
    },
    remove: (k) => {
      map.delete(k);
    },
  };
}

function resolveBackend(): DappPermissionsBackend {
  if (backendOverride !== null) {
    return backendOverride;
  }

  if (defaultBackend === null) {
    // SAFETY: Check React Native JSI runtime markers so Bun/Node test runners don't invoke Nitro C++.
    const rnGlobal = globalThis as GlobalWithRnRuntime;
    const isRn = Boolean(rnGlobal.RN$Bridgeless || rnGlobal.nativeCallSyncHook);

    if (!isRn) {
      defaultBackend = createMemoryBackend();

      return defaultBackend;
    }

    // SAFETY: Loaded lazily only inside a verified React Native JSI runtime (`RN$Bridgeless` / `nativeCallSyncHook`).
    const { createMMKV } = require('react-native-mmkv') as typeof import('react-native-mmkv');
    const store = createMMKV({ id: 'otaku.dapp.permissions' });
    defaultBackend = {
      getString: (k) => store.getString(k),
      set: (k, v) => {
        store.set(k, v);
      },
      remove: (k) => {
        store.remove(k);
      },
    };
  }

  return defaultBackend;
}

type CanonicalOrigin = {
  origin: string;
  hostname: string;
};

/**
 * Validates and canonicalizes a dApp URL into an allowed Web3 origin (`https://host[:port]`,
 * or `http://localhost[:port]` / `http://127.0.0.1[:port]` for local development).
 * Returns `null` for insecure `http://`, `file://`, `data:`, `javascript:`, or malformed URLs.
 */
export function parseTrustedDappOrigin(rawUrl: string): CanonicalOrigin | null {
  if (!rawUrl) {
    return null;
  }

  try {
    const parsed = new URL(rawUrl);
    const protocol = parsed.protocol.toLowerCase();
    const hostname = parsed.hostname.toLowerCase();

    if (!hostname) {
      return null;
    }

    const isSecureHttps = protocol === 'https:';

    const isLocalLoopback =
      protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1');

    if (!isSecureHttps && !isLocalLoopback) {
      return null;
    }

    return {
      origin: parsed.origin.toLowerCase(),
      hostname,
    };
  } catch (err: unknown) {
    console.warn(
      '[DappPermissionsService] Rejected malformed dApp origin URL:',
      err instanceof Error ? err.message : String(err)
    );

    return null;
  }
}

type PermissionChangeListener = () => void;

/**
 * Otaku `PermissionController`-grade hardware-sealed origin permission registry.
 *
 * Security invariants:
 * - Persisted strictly via StrongBox/TEE AES-256-GCM (`hw1:`) when native hardware keystore is
 *   present so MMKV disk tampering cannot inject unauthorized trusted origins.
 * - Scoped strictly by canonical `(origin, accountAddress)` with a 30-day bounded TTL.
 * - Unlocked RAM cache is scrubbed on `vaultService.lock()` and deleted on `vaultService.reset()`.
 */
class DappPermissionsService {
  #memoryCache: DappPermissionsMap | null = null;

  #listeners = new Set<PermissionChangeListener>();

  subscribe(listener: PermissionChangeListener): () => void {
    this.#listeners.add(listener);

    return () => {
      this.#listeners.delete(listener);
    };
  }

  #emitChange(): void {
    for (const listener of this.#listeners) {
      try {
        listener();
      } catch (err: unknown) {
        console.error('[DappPermissionsService] Listener error:', err);
      }
    }
  }

  async #sealPayload(plaintext: string): Promise<string> {
    if (nativeVaultSecurity.isAvailable()) {
      return nativeVaultSecurity.hardwareSeal(plaintext);
    }

    return `mem1:${plaintext}`;
  }

  async #openPayload(stored: string): Promise<string> {
    if (nativeVaultSecurity.isAvailable()) {
      if (!stored.startsWith('hw1:')) {
        throw new Error(
          '[DappPermissionsService] Refusing unsealed dApp permission payload on hardware-backed device.'
        );
      }

      return nativeVaultSecurity.hardwareOpen(stored);
    }

    if (stored.startsWith('mem1:')) {
      return stored.slice('mem1:'.length);
    }

    throw new Error('[DappPermissionsService] Unrecognized permission envelope prefix.');
  }

  async ensureLoaded(nowMs = Date.now()): Promise<DappPermissionsMap> {
    if (this.#memoryCache !== null) {
      return this.#memoryCache;
    }

    const stored = resolveBackend().getString(DAPP_SEALED_PERMISSIONS_KEY);

    if (!stored) {
      this.#memoryCache = {};

      return this.#memoryCache;
    }

    const plaintext = await this.#openPayload(stored);
    const decoded = parseJsonBody<DappPermissionsMap>(plaintext);
    const activeOnly: DappPermissionsMap = {};

    for (const [origin, entry] of Object.entries(decoded)) {
      if (entry.expiresAt > nowMs && entry.allowedAccounts.length > 0) {
        activeOnly[origin] = entry;
      }
    }

    this.#memoryCache = activeOnly;

    return activeOnly;
  }

  async #persist(nextMap: DappPermissionsMap): Promise<void> {
    const entries = Object.values(nextMap).sort((a, b) => a.lastUsedAt - b.lastUsedAt);

    const trimmedEntries =
      entries.length > MAX_STORED_ORIGINS
        ? entries.slice(entries.length - MAX_STORED_ORIGINS)
        : entries;

    const bounded: DappPermissionsMap = {};

    for (const item of trimmedEntries) {
      bounded[item.origin] = item;
    }

    this.#memoryCache = bounded;
    const sealed = await this.#sealPayload(JSON.stringify(bounded));
    resolveBackend().set(DAPP_SEALED_PERMISSIONS_KEY, sealed);
    this.#emitChange();
  }

  async hasPermission(
    rawUrl: string,
    accountAddress: string,
    nowMs = Date.now()
  ): Promise<boolean> {
    if (!accountAddress) {
      return false;
    }

    const canonical = parseTrustedDappOrigin(rawUrl);

    if (canonical === null) {
      return false;
    }

    const table = await this.ensureLoaded(nowMs);
    const entry = table[canonical.origin];

    if (!entry || entry.expiresAt <= nowMs) {
      return false;
    }

    return entry.allowedAccounts.includes(accountAddress);
  }

  async grantPermission(
    rawUrl: string,
    accountAddress: string,
    chains: string[] = DEFAULT_SOLANA_CHAINS,
    nowMs = Date.now()
  ): Promise<DappOriginPermission> {
    const canonical = parseTrustedDappOrigin(rawUrl);

    if (canonical === null) {
      throw new Error('Cannot grant wallet permission to an insecure or malformed origin.');
    }

    if (!accountAddress) {
      throw new Error('Cannot grant wallet permission without an active account address.');
    }

    const table = await this.ensureLoaded(nowMs);
    const existing = table[canonical.origin];

    const mergedAccounts = existing
      ? Array.from(new Set([...existing.allowedAccounts, accountAddress]))
      : [accountAddress];

    const record: DappOriginPermission = {
      origin: canonical.origin,
      hostname: canonical.hostname,
      allowedAccounts: mergedAccounts,
      chains: [...chains],
      grantedAt: existing?.grantedAt ?? nowMs,
      lastUsedAt: nowMs,
      expiresAt: nowMs + PERMISSION_TTL_MS,
    };

    await this.#persist({
      ...table,
      [canonical.origin]: record,
    });

    return record;
  }

  async touchPermission(rawUrl: string, nowMs = Date.now()): Promise<void> {
    const canonical = parseTrustedDappOrigin(rawUrl);

    if (canonical === null) {
      return;
    }

    const table = await this.ensureLoaded(nowMs);
    const existing = table[canonical.origin];

    if (!existing || existing.expiresAt <= nowMs) {
      return;
    }

    await this.#persist({
      ...table,
      [canonical.origin]: {
        ...existing,
        lastUsedAt: nowMs,
        expiresAt: nowMs + PERMISSION_TTL_MS,
      },
    });
  }

  async revokePermission(rawUrlOrOrigin: string): Promise<boolean> {
    const canonical = parseTrustedDappOrigin(rawUrlOrOrigin);
    const key = canonical ? canonical.origin : rawUrlOrOrigin.toLowerCase();
    const table = await this.ensureLoaded();

    if (!(key in table)) {
      return false;
    }

    const next: DappPermissionsMap = {};

    for (const [origin, entry] of Object.entries(table)) {
      if (origin !== key) {
        next[origin] = entry;
      }
    }

    await this.#persist(next);

    return true;
  }

  getActivePermissionsSnapshot(nowMs = Date.now()): DappOriginPermission[] {
    if (this.#memoryCache === null) {
      return [];
    }

    return Object.values(this.#memoryCache)
      .filter((entry) => entry.expiresAt > nowMs && entry.allowedAccounts.length > 0)
      .sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  }

  wipeMemoryCache(): void {
    this.#memoryCache = null;
    this.#emitChange();
  }

  clearAll(): void {
    this.#memoryCache = null;
    resolveBackend().remove(DAPP_SEALED_PERMISSIONS_KEY);
    this.#emitChange();
  }
}

export const dappPermissionsService = new DappPermissionsService();
