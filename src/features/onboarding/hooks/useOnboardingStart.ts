import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { AppConfig } from '@/config/app';
import { openExternalUrl } from '@/services/browser/openExternalUrl';
import { onboardingRepository } from '../data/onboardingRepository';

/** Screen-ready state and actions for the onboarding start screen. */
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

  return { agreed, toggleAgreed, openTerms, createWallet, importWallet };
}
