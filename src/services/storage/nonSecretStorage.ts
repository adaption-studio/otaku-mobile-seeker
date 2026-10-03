import { createMMKV } from 'react-native-mmkv';

import type { StorageKey } from './keys';

/**
 * Synchronous, non-secret key-value storage backed by MMKV.
 *
 * Never store secrets here: no Seed Vault tokens, PINs, seed phrases, private
 * keys, or raw signing material. Those belong to Seed Vault / secure storage.
 */
const store = createMMKV({ id: 'otaku.nonsecret' });

export const nonSecretStorage = {
  getBoolean(key: StorageKey): boolean | undefined {
    return store.getBoolean(key);
  },

  setBoolean(key: StorageKey, value: boolean): void {
    store.set(key, value);
  },

  getString(key: StorageKey): string | undefined {
    return store.getString(key);
  },

  setString(key: StorageKey, value: string): void {
    store.set(key, value);
  },

  remove(key: StorageKey): void {
    store.remove(key);
  },
};

/** Subscribe to changes for a single key. Returns an unsubscribe function. */
export function subscribeToStorage(key: StorageKey, listener: () => void): () => void {
  const handle = store.addOnValueChangedListener((changedKey) => {
    if (changedKey === key) {
      listener();
    }
  });

  return () => handle.remove();
}
