import { useSyncExternalStore } from 'react';

import { StorageKeys } from '@/services/storage/keys';
import { subscribeToStorage } from '@/services/storage/nonSecretStorage';
import { profileRepository, type WalletProfile } from './profileRepository';

/**
 * Reactive read of the wallet's public display profile (backend-assigned
 * username / display name / avatar). Re-renders when the profile is updated.
 */
export function useWalletProfile(): WalletProfile | null {
  return useSyncExternalStore(
    (onStoreChange) => subscribeToStorage(StorageKeys.walletProfile, onStoreChange),
    () => profileRepository.get(),
    () => null
  );
}
