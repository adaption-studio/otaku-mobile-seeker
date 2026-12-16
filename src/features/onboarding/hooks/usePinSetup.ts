import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { vaultService } from '@/services/vault';
import { generateBip39Mnemonic } from '@/services/wallet/solanaKeyDerivation';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import { onboardingRepository } from '../data/onboardingRepository';
import { onboardingSession } from '../data/onboardingSession';
import { OnboardingCopy } from '../domain/onboardingCopy';

const PIN_LENGTH = 4;

type PinStep = 'set' | 'confirm';

/**
 * Set-then-confirm PIN flow for onboarding, driven by the on-screen keypad. On
 * match we store a salted hash and flip the onboarding flag, which re-renders the
 * root guard into `(app)`.
 */
export function usePinSetup() {
  const [step, setStep] = useState<PinStep>('set');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const firstPinRef = useRef('');
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const finish = useCallback(async (pin: string) => {
    if (
      walletAccountService.isSeekerConnectMode() &&
      onboardingSession.getPendingKeyring() === null
    ) {
      onboardingRepository.setLockEnabled(false);
      onboardingRepository.setCompleted(true);
      router.replace('/portfolio');

      return;
    }

    setIsWorking(true);

    try {
      const pending = onboardingSession.getPendingKeyring() ?? {
        type: 'HD Key Tree',
        data: {
          mnemonic: generateBip39Mnemonic(128),
          numberOfAccounts: 1,
          hdPath: "m/44'/501'/0'/0'",
        },
      };

      // 1. Initialize and encrypt StrongBox-sealed 900k-iteration AES-256-GCM vault
      await vaultService.init(pin, pending);
      onboardingSession.clear();

      // 2. Mark onboarding complete
      onboardingRepository.setCompleted(true);

      // Explicitly enter the app; don't rely solely on the route guard flip.
      router.replace('/portfolio');
    } catch (err: unknown) {
      console.error('[usePinSetup] Failed to initialize vault:', err);
      setError('Failed to secure wallet. Please try again.');
    } finally {
      if (isMountedRef.current) {
        setIsWorking(false);
      }
    }
  }, []);

  const appendDigit = useCallback((digit: string) => {
    setError(null);
    setValue((current) => (current.length >= PIN_LENGTH ? current : current + digit));
  }, []);

  const removeDigit = useCallback(() => {
    setError(null);
    setValue((current) => current.slice(0, -1));
  }, []);

  useEffect(() => {
    if (value.length !== PIN_LENGTH) {
      return;
    }

    if (step === 'set') {
      firstPinRef.current = value;
      setValue('');
      setStep('confirm');

      return;
    }

    if (value === firstPinRef.current) {
      void finish(value);
    } else {
      setError(OnboardingCopy.pin.mismatch);
      firstPinRef.current = '';
      setValue('');
      setStep('set');
    }
  }, [value, step, finish]);

  return { step, value, appendDigit, removeDigit, error, isWorking };
}
