import { useCallback, useEffect, useRef, useState } from 'react';

import { hasAppPin, verifyAppPin } from '@/services/auth/appPin';
import { authenticate, isBiometricAvailable } from '@/services/auth/deviceAuth';
import { vaultService } from '@/services/vault';
import { onboardingRepository } from '../data/onboardingRepository';
import { OnboardingCopy } from '../domain/onboardingCopy';

const PIN_LENGTH = 4;

/**
 * App-lock unlock orchestration. The typed PIN is verified against the locally
 * stored salted hash; biometrics (when enabled and enrolled) is an OS-backed
 * shortcut. The app never stores the PIN itself.
 */
export function useUnlock(onUnlocked: () => void) {
  const onUnlockedRef = useRef(onUnlocked);
  onUnlockedRef.current = onUnlocked;

  const workingRef = useRef(false);
  const autoBiometricRef = useRef(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [pin, setPin] = useState('');
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const biometricEnabled = onboardingRepository.getLockMethod() === 'biometric';
  const showBiometric = biometricAvailable && biometricEnabled;

  const finish = useCallback(() => {
    onUnlockedRef.current();
  }, []);

  const unlockWithBiometric = useCallback(async () => {
    if (workingRef.current) {
      return;
    }

    workingRef.current = true;
    setIsWorking(true);
    setError(null);

    let success = false;

    try {
      const authOk = await authenticate(OnboardingCopy.unlock.reason);

      if (authOk) {
        if (await vaultService.hasVault()) {
          success = await vaultService.unlockWithBiometric();
        } else {
          success = true;
        }
      }
    } finally {
      workingRef.current = false;
      setIsWorking(false);
    }

    if (success) {
      finish();
    } else {
      setError(OnboardingCopy.unlock.error);
    }
  }, [finish]);

  const submitPin = useCallback(
    async (value: string) => {
      if (workingRef.current) {
        return;
      }

      workingRef.current = true;
      setIsWorking(true);
      setError(null);

      let success = false;

      try {
        if (await vaultService.hasVault()) {
          success = await vaultService.unlock(value);
        } else if (hasAppPin()) {
          success = await verifyAppPin(value);
        } else {
          success = await authenticate(OnboardingCopy.unlock.reason);
        }
      } finally {
        workingRef.current = false;
        setIsWorking(false);
      }

      if (success) {
        finish();
      } else {
        setPin('');
        setError(OnboardingCopy.unlock.wrongPin);
      }
    },
    [finish],
  );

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

  useEffect(() => {
    if (pin.length === PIN_LENGTH) {
      void submitPin(pin);
    }
  }, [pin, submitPin]);

  // Auto-prompt biometrics once, when enabled and available.
  useEffect(() => {
    if (showBiometric && !autoBiometricRef.current) {
      autoBiometricRef.current = true;
      void unlockWithBiometric();
    }
  }, [showBiometric, unlockWithBiometric]);

  const appendDigit = useCallback((digit: string) => {
    setError(null);
    setPin((current) => (current.length >= PIN_LENGTH ? current : current + digit));
  }, []);

  const removeDigit = useCallback(() => {
    setError(null);
    setPin((current) => current.slice(0, -1));
  }, []);

  return {
    biometricAvailable: showBiometric,
    pin,
    appendDigit,
    removeDigit,
    unlock: unlockWithBiometric,
    isWorking,
    error,
  };
}
