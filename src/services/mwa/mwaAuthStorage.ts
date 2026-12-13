import { parseJsonBody } from '@/services/api/json';
import { nativeVaultSecurity } from '@/services/security/nativeVaultSecurity';

const MWA_SEALED_PROVENANCE_KEY = 'mwa.sealed_provenance.v1';

export type MwaProvenanceRecord = {
  identityKey: string;
  name: string;
  uri: string;
  hostname: string;
  callingPackage: string | null;
  associationSource: string;
  verifyValidation: 'VALID' | 'INVALID' | 'UNKNOWN';
  isLocallyVerifiedHttpsOrigin: boolean;
  publicKey: string;
  authorizedAt: number;
};

type MwaProvenanceMap = Record<string, MwaProvenanceRecord>;

export interface MwaStorageBackend {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
}

type GlobalWithRnRuntime = {
  RN$Bridgeless?: boolean;
  nativeCallSyncHook?: boolean;
};

let storageBackendOverride: MwaStorageBackend | null = null;

let defaultStorageBackend: MwaStorageBackend | null = null;

export function setMwaStorageBackendForTests(override: MwaStorageBackend | null): void {
  storageBackendOverride = override;
}

function createMemoryBackend(): MwaStorageBackend {
  const map = new Map<string, string>();

  return {
    getString: (key) => map.get(key),
    set: (key, value) => {
      map.set(key, value);
    },
    remove: (key) => {
      map.delete(key);
    },
  };
}

function resolveStorageBackend(): MwaStorageBackend {
  if (storageBackendOverride !== null) {
    return storageBackendOverride;
  }

  if (defaultStorageBackend === null) {
    // SAFETY: Check React Native JSI runtime markers so Bun/Node test runners don't invoke Nitro C++.
    const rnGlobal = globalThis as GlobalWithRnRuntime;
    const isReactNativeRuntime = Boolean(rnGlobal.RN$Bridgeless || rnGlobal.nativeCallSyncHook);

    if (!isReactNativeRuntime) {
      defaultStorageBackend = createMemoryBackend();

      return defaultStorageBackend;
    }

    // SAFETY: Loaded lazily only inside a verified React Native JSI runtime (`RN$Bridgeless` / `nativeCallSyncHook`).
    const { createMMKV } = require('react-native-mmkv') as typeof import('react-native-mmkv');
    const store = createMMKV({ id: 'otaku.mwa.cipher' });
    defaultStorageBackend = {
      getString: (key) => store.getString(key),
      set: (key, value) => {
        store.set(key, value);
      },
      remove: (key) => {
        store.remove(key);
      },
    };
  }

  return defaultStorageBackend;
}

/**
 * Hardware-sealed StrongBox/TEE storage (`hw1:` AES-256-GCM via `nativeVaultSecurity`)
 * for MWA 2.0 session provenance records.
 *
 * - Never writes plaintext session metadata or tokens to MMKV.
 * - `wipeMemoryCache()` scrubs the unlocked RAM cache whenever `vaultService.lock()` runs.
 * - `clearAll()` deletes both RAM state and ciphertext on `vaultService.reset()`.
 */
class MwaAuthStorage {
  #memoryCache: MwaProvenanceMap | null = null;

  async #load(): Promise<MwaProvenanceMap> {
    if (this.#memoryCache !== null) {
      return this.#memoryCache;
    }

    const sealed = resolveStorageBackend().getString(MWA_SEALED_PROVENANCE_KEY);

    if (!sealed) {
      this.#memoryCache = {};

      return this.#memoryCache;
    }

    if (!sealed.startsWith('hw1:')) {
      throw new Error('[MwaAuthStorage] Refusing unsealed MWA provenance payload.');
    }

    const plaintext = await nativeVaultSecurity.hardwareOpen(sealed);
    const parsed = parseJsonBody<MwaProvenanceMap>(plaintext);
    this.#memoryCache = parsed;

    return parsed;
  }

  async #persist(records: MwaProvenanceMap): Promise<void> {
    this.#memoryCache = records;
    const sealed = await nativeVaultSecurity.hardwareSeal(JSON.stringify(records));
    resolveStorageBackend().set(MWA_SEALED_PROVENANCE_KEY, sealed);
  }

  async recordAuthorization(record: MwaProvenanceRecord): Promise<void> {
    const current = await this.#load();
    await this.#persist({
      ...current,
      [record.identityKey]: record,
    });
  }

  async getProvenance(identityKey: string): Promise<MwaProvenanceRecord | null> {
    const current = await this.#load();

    return current[identityKey] ?? null;
  }

  async removeProvenance(identityKey: string): Promise<void> {
    const current = await this.#load();

    if (!(identityKey in current)) {
      return;
    }

    const next: MwaProvenanceMap = {};

    for (const [key, value] of Object.entries(current)) {
      if (key !== identityKey) {
        next[key] = value;
      }
    }

    await this.#persist(next);
  }

  wipeMemoryCache(): void {
    this.#memoryCache = null;
  }

  clearAll(): void {
    this.#memoryCache = null;
    resolveStorageBackend().remove(MWA_SEALED_PROVENANCE_KEY);
  }
}

export const mwaAuthStorage = new MwaAuthStorage();
