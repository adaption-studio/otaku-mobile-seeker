import { useCallback, useEffect, useState } from 'react';

import { isBiometricAvailable } from '@/services/auth/deviceAuth';
import { onboardingRepository } from '../data/onboardingRepository';

/**
 * Screen-ready state for the onboarding app-lock step.
 *
 * A security PIN is always required; biometrics (when enrolled) is an optional
 * unlock shortcut. Persisting the choice happens in `prepare`; the PIN itself is
 * set on the next step and never stored by the app.
 */
export function useLockSetup() {
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);

  useEffect(() => {
    let isMounted = true;
    isBiometricAvailable()
      .then((available) => {
        if (isMounted) {
          setBiometricAvailable(available);
        }
      })
      .catch(() => {
        if (isMounted) {
          setBiometricAvailable(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const toggleBiometric = useCallback((enabled: boolean) => {
    setBiometricEnabled(enabled);

    if (enabled) {
      setPinEnabled(true);
    }
  }, []);

  const togglePin = useCallback(
    (enabled: boolean) => {
      if (biometricEnabled) {
        return;
      }

      setPinEnabled(enabled);
    },
    [biometricEnabled],
  );

  const canContinue = pinEnabled;

  const prepare = useCallback(() => {
    if (!canContinue) {
      return;
    }

    onboardingRepository.setLockEnabled(true);
    onboardingRepository.setLockMethod(biometricEnabled ? 'biometric' : 'passcode');
  }, [biometricEnabled, canContinue]);

  return {
    biometricAvailable,
    biometricEnabled,
    pinEnabled,
    toggleBiometric,
    togglePin,
    canContinue,
    prepare,
  };
}
