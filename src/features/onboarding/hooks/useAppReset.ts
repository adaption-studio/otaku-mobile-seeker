import { useCallback } from 'react';

import { vaultService } from '@/services/vault';
import { onboardingRepository } from '../data/onboardingRepository';
import { onboardingSession } from '../data/onboardingSession';

/**
 * Resets the app to onboarding, clearing encrypted vault slots, StrongBox
 * keychain secrets, PIN rate-limiter state, in-memory keyrings, and preferences.
 */
export function useAppReset() {
  return useCallback(() => {
    onboardingSession.clear();
    onboardingRepository.setLockEnabled(false);
    onboardingRepository.setLockMethod('biometric');
    onboardingRepository.setCompleted(false);
    void vaultService.reset();
  }, []);
}
