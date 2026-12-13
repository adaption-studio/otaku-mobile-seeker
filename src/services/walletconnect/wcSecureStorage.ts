import { gcm } from '@noble/ciphers/aes.js';
import { safeJsonParse, safeJsonStringify } from '@walletconnect/safe-json';

import { nativeVaultSecurity } from '@/services/security/nativeVaultSecurity';

const WC_STORAGE_MASTER_KEY_SLOT = 'otaku.wc2.storage.key.v1';

const HW_SEAL_PREFIX = 'hw1:';

const CIPHER_ENVELOPE_PREFIX = 'wc1:';

const KEY_BYTES = 32;

const IV_BYTES = 12;

const sharedEncoder = new TextEncoder();

const sharedDecoder = new TextDecoder();

export interface WcCipherBackend {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
  getAllKeys(): string[];
  clearAll(): void;
}

export interface WcMasterKeyStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

type GlobalWithRnRuntime = {
  RN$Bridgeless?: boolean;
  nativeCallSyncHook?: boolean;
};

type CachedMasterKeyState = {
  persistedSlotValue: string;
  keyBytes: Uint8Array;
};

let cipherBackendOverride: WcCipherBackend | null = null;

let defaultMmkvBackend: WcCipherBackend | null = null;

let masterKeyStoreOverride: WcMasterKeyStore | null = null;

let cachedMasterKey: CachedMasterKeyState | null = null;

function wipeMasterKeyCacheInternal(): void {
  if (cachedMasterKey !== null) {
    cachedMasterKey.keyBytes.fill(0);
    cachedMasterKey = null;
  }
}

export function setWcMasterKeyStoreForTests(override: WcMasterKeyStore | null): void {
  wipeMasterKeyCacheInternal();
  masterKeyStoreOverride = override;
}

export function setWcCipherBackendForTests(override: WcCipherBackend | null): void {
  wipeMasterKeyCacheInternal();
  cipherBackendOverride = override;
}

async function resolveMasterKeyStore(): Promise<WcMasterKeyStore> {
  if (masterKeyStoreOverride !== null) {
    return masterKeyStoreOverride;
  }

  return import('expo-secure-store');
}

function createMemoryCipherBackend(): WcCipherBackend {
  const map = new Map<string, string>();

  return {
    getString: (key) => map.get(key),
    set: (key, value) => {
      map.set(key, value);
    },
    remove: (key) => {
      map.delete(key);
    },
    getAllKeys: () => Array.from(map.keys()),
    clearAll: () => {
      map.clear();
    },
  };
}

function resolveCipherBackend(): WcCipherBackend {
  if (cipherBackendOverride !== null) {
    return cipherBackendOverride;
  }

  if (defaultMmkvBackend === null) {
    // SAFETY: Check React Native JSI runtime markers so Bun/Node test runners don't invoke Nitro C++.
    const rnGlobal = globalThis as GlobalWithRnRuntime;
    const isReactNativeRuntime = Boolean(rnGlobal.RN$Bridgeless || rnGlobal.nativeCallSyncHook);

    if (!isReactNativeRuntime) {
      defaultMmkvBackend = createMemoryCipherBackend();

      return defaultMmkvBackend;
    }

    // SAFETY: Loaded lazily only inside a verified React Native JSI runtime (`RN$Bridgeless` / `nativeCallSyncHook`).
    const { createMMKV } = require('react-native-mmkv') as typeof import('react-native-mmkv');
    const store = createMMKV({ id: 'otaku.wc2.cipher' });
    defaultMmkvBackend = {
      getString: (key) => store.getString(key),
      set: (key, value) => store.set(key, value),
      remove: (key) => {
        store.remove(key);
      },
      getAllKeys: () => store.getAllKeys(),
      clearAll: () => store.clearAll(),
    };
  }

  return defaultMmkvBackend;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';

  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }

  return hex;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  const out = new Uint8Array(clean.length / 2);

  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }

  return out;
}

function randomBytes(size: number): Uint8Array {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error('[WcSecureStorage] Secure CSPRNG (crypto.getRandomValues) is unavailable');
  }

  const out = new Uint8Array(size);
  globalThis.crypto.getRandomValues(out);

  return out;
}

async function loadOrCreateMasterKey(): Promise<Uint8Array> {
  const keyStore = await resolveMasterKeyStore();
  const existing = await keyStore.getItemAsync(WC_STORAGE_MASTER_KEY_SLOT);

  if (existing) {
    if (nativeVaultSecurity.isAvailable() && !existing.startsWith(HW_SEAL_PREFIX)) {
      wipeMasterKeyCacheInternal();
      throw new Error('[WcSecureStorage] Refusing unsealed WalletConnect storage key on hardware device');
    }

    if (cachedMasterKey !== null && cachedMasterKey.persistedSlotValue === existing) {
      return new Uint8Array(cachedMasterKey.keyBytes);
    }

    wipeMasterKeyCacheInternal();

    if (nativeVaultSecurity.isAvailable()) {
      const unsealedHex = await nativeVaultSecurity.hardwareOpen(existing);
      const rawBytes = hexToBytes(unsealedHex);
      cachedMasterKey = {
        persistedSlotValue: existing,
        keyBytes: new Uint8Array(rawBytes),
      };

      return rawBytes;
    }

    if (!existing.startsWith(HW_SEAL_PREFIX)) {
      const rawBytes = hexToBytes(existing);
      cachedMasterKey = {
        persistedSlotValue: existing,
        keyBytes: new Uint8Array(rawBytes),
      };

      return rawBytes;
    }
  }

  wipeMasterKeyCacheInternal();
  const generated = randomBytes(KEY_BYTES);

  try {
    const keyHex = bytesToHex(generated);

    const toPersist = nativeVaultSecurity.isAvailable()
      ? await nativeVaultSecurity.hardwareSeal(keyHex)
      : keyHex;

    await keyStore.setItemAsync(WC_STORAGE_MASTER_KEY_SLOT, toPersist);
    cachedMasterKey = {
      persistedSlotValue: toPersist,
      keyBytes: new Uint8Array(generated),
    };

    return new Uint8Array(generated);
  } finally {
    generated.fill(0);
  }
}

async function encryptRecord(plaintext: string): Promise<string> {
  const key = await loadOrCreateMasterKey();
  const iv = randomBytes(IV_BYTES);
  const plaintextBytes = sharedEncoder.encode(plaintext);

  try {
    const encrypted = gcm(key, iv).encrypt(plaintextBytes);

    return `${CIPHER_ENVELOPE_PREFIX}${bytesToHex(iv)}:${bytesToHex(encrypted)}`;
  } finally {
    key.fill(0);
    iv.fill(0);
    plaintextBytes.fill(0);
  }
}

async function decryptRecord(envelope: string): Promise<string | undefined> {
  if (!envelope.startsWith(CIPHER_ENVELOPE_PREFIX)) {
    console.warn('[WcSecureStorage] Ignoring storage record without wc1 cipher envelope.');

    return undefined;
  }

  const parts = envelope.split(':');

  if (parts.length !== 3 || !parts[1] || !parts[2]) {
    console.warn('[WcSecureStorage] Ignoring malformed wc1 cipher envelope.');

    return undefined;
  }

  const key = await loadOrCreateMasterKey();
  const iv = hexToBytes(parts[1]);
  const ciphertext = hexToBytes(parts[2]);
  let plaintext: Uint8Array | null = null;

  try {
    plaintext = gcm(key, iv).decrypt(ciphertext);

    return sharedDecoder.decode(plaintext);
  } catch (err: unknown) {
    console.warn(
      '[WcSecureStorage] Failed to authenticate WalletConnect storage record:',
      err instanceof Error ? err.message : String(err)
    );

    return undefined;
  } finally {
    key.fill(0);
    iv.fill(0);
    ciphertext.fill(0);
    plaintext?.fill(0);
  }
}

/**
 * Hardware-sealed AES-256-GCM implementation of WalletConnect's `IKeyValueStorage`.
 *
 * Caches the unsealed 32-byte key in RAM only while the wallet is unlocked
 * (avoiding 50+ redundant StrongBox IPC calls during multi-session startup) while
 * verifying the persisted `hw1:` envelope on every read and zeroing RAM on lock.
 */
export class KeyValueStorage {
  async getKeys(): Promise<string[]> {
    return resolveCipherBackend().getAllKeys();
  }

  async getEntries<T = string>(): Promise<[string, T][]> {
    const keys = await this.getKeys();
    const entries: [string, T][] = [];

    for (const key of keys) {
      const item = await this.getItem<T>(key);

      if (item !== undefined) {
        entries.push([key, item]);
      }
    }

    return entries;
  }

  async getItem<T = string>(key: string): Promise<T | undefined> {
    const rawEnvelope = resolveCipherBackend().getString(key);

    if (!rawEnvelope) {
      return undefined;
    }

    const decrypted = await decryptRecord(rawEnvelope);

    if (decrypted === undefined) {
      return undefined;
    }

    // SAFETY: `safeJsonParse` restores the exact value serialized by `safeJsonStringify`.
    return safeJsonParse(decrypted) as T;
  }

  async setItem<T = string>(key: string, value: T): Promise<void> {
    const serialized = safeJsonStringify(value);
    const encrypted = await encryptRecord(serialized);
    resolveCipherBackend().set(key, encrypted);
  }

  async removeItem(key: string): Promise<void> {
    resolveCipherBackend().remove(key);
  }

  wipeMemoryCache(): void {
    wipeMasterKeyCacheInternal();
  }

  async clearAll(): Promise<void> {
    wipeMasterKeyCacheInternal();
    resolveCipherBackend().clearAll();
    const keyStore = await resolveMasterKeyStore();
    await keyStore.deleteItemAsync(WC_STORAGE_MASTER_KEY_SLOT);
  }
}

export const wcSecureStorage = new KeyValueStorage();

export default KeyValueStorage;
