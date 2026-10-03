import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { AppConfig } from '@/config/app';
import { openExternalUrl } from '@/services/browser/openExternalUrl';
import { onboardingRepository } from '../data/onboardingRepository';

/**
 * Screen-ready state and actions for the onboarding start screen.
 *
 * Seed Vault wiring is temporarily disabled while the in-app screens are built
 * out. Re-enable once testing against a Seeker / Seed Vault simulator:
 *
 *   const { showError, showSuccess } = useNotification();
 *   await seedVaultWallet.createSeed(); // or .importSeed()
 *
 * For now the actions route into the main app so the flow stays navigable.
 */
export function useOnboardingStart() {
  const [agreed, setAgreed] = useState(() => onboardingRepository.hasAcceptedTerms());

  const toggleAgreed = useCallback(() => {
    setAgreed((current) => {
      const next = !current;
      onboardingRepository.setAcceptedTerms(next);

      return next;
    });
  }, []);

  const openTerms = useCallback(() => {
    void openExternalUrl(AppConfig.links.terms);
  }, []);

  const createWallet = useCallback(() => {
    if (!agreed) {
      return;
    }

    router.push('/(auth)/create-wallet');
  }, [agreed]);

  const importWallet = useCallback(() => {
    if (!agreed) {
      return;
    }

    router.push('/(auth)/import-wallet');
  }, [agreed]);

  return { agreed, toggleAgreed, openTerms, createWallet, importWallet, isWorking: false };
}
