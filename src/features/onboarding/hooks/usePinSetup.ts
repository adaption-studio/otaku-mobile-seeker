import { useCallback, useEffect, useRef, useState } from 'react';

import { setAppPin } from '@/services/auth/appPin';
import { onboardingRepository } from '../data/onboardingRepository';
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
    setIsWorking(true);

    try {
      await setAppPin(pin);
      onboardingRepository.setCompleted(true);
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
