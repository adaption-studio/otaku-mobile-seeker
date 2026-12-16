import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { AppConfig } from '@/config/app';
import { authRepository } from '@/features/auth/data/authRepository';
import { ApiError, isTransientApiError } from '@/services/api/apiError';
import { openExternalUrl } from '@/services/browser/openExternalUrl';
import { isSeekerDevice, seekerConnectService } from '@/services/seeker';
import { useNotification } from '@/shared/providers/NotificationProvider';
import { onboardingRepository } from '../data/onboardingRepository';
import { onboardingSession } from '../data/onboardingSession';

/**
 * Screen-ready state and actions for the onboarding start screen.
 *
 * Automatically detects Solana Seeker hardware (via Platform.constants + certified
 * Seeker Connect wallet availability) so Seeker users see Seeker Connect side-by-side
 * with Create Wallet, while preserving the non-custodial vault creation & import flows.
 */
export function useOnboardingStart() {
  const { showError } = useNotification();
  const [agreed, setAgreed] = useState(() => onboardingRepository.hasAcceptedTerms());
  const [isSeeker, setIsSeeker] = useState(() => isSeekerDevice());
  const [isConnectingSeeker, setIsConnectingSeeker] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return undefined;
    }

    let active = true;

    void seekerConnectService.checkCertifiedWalletAvailable().then((available) => {
      if (active && available) {
        setIsSeeker(true);
      }
    });

    return () => {
      active = false;
    };
  }, []);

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
    if (!agreed || isConnectingSeeker) {
      return;
    }

    router.push('/(auth)/create-wallet');
  }, [agreed, isConnectingSeeker]);

  const importWallet = useCallback(() => {
    if (!agreed || isConnectingSeeker) {
      return;
    }

    router.push('/(auth)/import-wallet');
  }, [agreed, isConnectingSeeker]);

  const connectSeeker = useCallback(async () => {
    if (!agreed || isConnectingSeeker) {
      return;
    }

    setIsConnectingSeeker(true);

    try {
      try {
        await authRepository.establishSeekerSiwsSession();
      } catch (siwsErr) {
        const isOffline =
          isTransientApiError(siwsErr) ||
          (siwsErr instanceof ApiError && siwsErr.code === 'offline');

        if (!isOffline) {
          throw siwsErr;
        }

        await seekerConnectService.connectAndActivateAccount();
      }

      onboardingSession.clear();
      router.push('/(auth)/referral');
    } catch (err) {
      if (err instanceof Error && seekerConnectService.isUserDismissedSeekerError(err)) {
        console.warn('[useOnboardingStart] Seeker Connect dismissed by user:', err.message);
      } else {
        showError(
          err instanceof Error
            ? err.message
            : 'Unable to connect your Seeker wallet. Please try again.',
        );
      }
    } finally {
      setIsConnectingSeeker(false);
    }
  }, [agreed, isConnectingSeeker, showError]);

  return {
    agreed,
    toggleAgreed,
    openTerms,
    createWallet,
    importWallet,
    connectSeeker,
    isSeeker,
    isConnectingSeeker,
    isWorking: isConnectingSeeker,
  };
}
