import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

/** Persistence for non-secret onboarding progress. */
export const onboardingRepository = {
  hasAcceptedTerms(): boolean {
    return nonSecretStorage.getBoolean(StorageKeys.onboardingAcceptedTerms) ?? false;
  },

  setAcceptedTerms(accepted: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.onboardingAcceptedTerms, accepted);
  },
};
