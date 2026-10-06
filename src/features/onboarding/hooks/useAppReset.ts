import { useCallback } from 'react';

import { clearAppPin } from '@/services/auth/appPin';
import { onboardingRepository } from '../data/onboardingRepository';

/**
 * Returns the app to onboarding and clears local preferences, including the app
 * PIN hash. Seed Vault custody is untouched. Flipping the completed flag
 * re-renders the root guard, which routes back to `(auth)`.
 */
export function useAppReset() {
  return useCallback(() => {
    onboardingRepository.setLockEnabled(false);
    onboardingRepository.setLockMethod('biometric');
    onboardingRepository.setCompleted(false);
    void clearAppPin();
  }, []);
}
