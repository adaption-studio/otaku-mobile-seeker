import { useSyncExternalStore } from 'react';

import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage, subscribeToStorage } from '@/services/storage/nonSecretStorage';
import { profileRepository, type WalletProfile } from './profileRepository';

let cachedRaw: string | undefined;

let cachedProfile: WalletProfile | null = null;

/**
 * Parses the profile only when the raw stored value changes, so the value
 * returned to `useSyncExternalStore` is referentially stable (avoids the
 * "getSnapshot should be cached" infinite-render loop).
 */
function getSnapshot(): WalletProfile | null {
  const raw = nonSecretStorage.getString(StorageKeys.walletProfile);

  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedProfile = raw === undefined || raw.length === 0 ? null : profileRepository.get();
  }

  return cachedProfile;
}

/**
 * Reactive read of the wallet's public display profile (backend-assigned
 * username / display name / avatar). Re-renders when the profile is updated.
 */
export function useWalletProfile(): WalletProfile | null {
  return useSyncExternalStore(
    (onStoreChange) => subscribeToStorage(StorageKeys.walletProfile, onStoreChange),
    getSnapshot,
    () => null
  );
}
