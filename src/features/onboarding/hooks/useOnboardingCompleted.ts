import { useSyncExternalStore } from 'react';

import { StorageKeys } from '@/services/storage/keys';
import { subscribeToStorage } from '@/services/storage/nonSecretStorage';
import { onboardingRepository } from '../data/onboardingRepository';

/** Reactive read of the onboarding-completed flag (drives the protected routes). */
export function useOnboardingCompleted(): boolean {
  return useSyncExternalStore(
    (onStoreChange) => subscribeToStorage(StorageKeys.onboardingCompleted, onStoreChange),
    () => onboardingRepository.isCompleted(),
    () => false,
  );
}
