import { useCallback, useEffect, useRef, useState } from 'react';

import { authenticate, isBiometricAvailable } from '@/services/auth/deviceAuth';
import { PinRateLimiter, VaultLockoutError, vaultService } from '@/services/vault';
import { onboardingRepository } from '../data/onboardingRepository';
import { OnboardingCopy } from '../domain/onboardingCopy';

const PIN_LENGTH = 4;

function formatLockoutMessage(seconds: number): string {
  return `Too many attempts. Try again in ${String(seconds)}s.`;
}

/**
 * App-lock unlock orchestration backed by the StrongBox-sealed 900k-iteration
 * AES-GCM vault, kernel `CryptoObject`-bound `SecureKeychain` biometrics, and
 * persistent native exponential PIN rate limiting.
 */
export function useUnlock(onUnlocked: () => void) {
  const onUnlockedRef = useRef(onUnlocked);
  onUnlockedRef.current = onUnlocked;

  const workingRef = useRef(false);
  const autoBiometricRef = useRef(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [pin, setPin] = useState('');
  const [isWorking, setIsWorking] = useState(false);
  const [lockoutRemainingSec, setLockoutRemainingSec] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const biometricEnabled = onboardingRepository.getLockMethod() === 'biometric';
  const showBiometric = biometricAvailable && biometricEnabled;

  const finish = useCallback(() => {
    onUnlockedRef.current();
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitialLockout(): Promise<void> {
      try {
        const remainingMs = await PinRateLimiter.getRemainingLockoutMs();

        if (active && remainingMs > 0) {
          const secs = Math.ceil(remainingMs / 1_000);
          setLockoutRemainingSec(secs);
          setError(formatLockoutMessage(secs));
        }
      } catch (err: unknown) {
        console.warn(
          '[useUnlock] Unable to inspect initial lockout state:',
          err instanceof Error ? err.message : String(err)
        );
      }
    }

    void loadInitialLockout();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (lockoutRemainingSec <= 0) {
      return undefined;
    }

    const timer = setInterval(() => {
      setLockoutRemainingSec((prev) => {
        const next = Math.max(0, prev - 1);
        setError(next > 0 ? formatLockoutMessage(next) : null);

        return next;
      });
    }, 1_000);

    return () => clearInterval(timer);
  }, [lockoutRemainingSec]);

  const unlockWithBiometric = useCallback(async () => {
    if (workingRef.current) {
      return;
    }

    workingRef.current = true;
    setIsWorking(true);
    setError(null);

    let success = false;
    let lockoutError: VaultLockoutError | null = null;

    try {
      if (await vaultService.hasVault()) {
        if (vaultService.hasHardwareBiometricGate()) {
          // Single OS BiometricPrompt bound to AndroidKeyStore CryptoObject
          success = await vaultService.unlockWithBiometric(
            OnboardingCopy.unlock.reason,
            'Use PIN'
          );
        } else if (await authenticate(OnboardingCopy.unlock.reason)) {
          success = await vaultService.unlockWithBiometric();
        }
      } else {
        success = await authenticate(OnboardingCopy.unlock.reason);
      }
    } catch (err: unknown) {
      if (err instanceof VaultLockoutError) {
        lockoutError = err;
      } else {
        console.error('[useUnlock] Biometric unlock failed:', err);
      }
    } finally {
      workingRef.current = false;
      setIsWorking(false);
    }

    if (lockoutError !== null) {
      const secs = Math.ceil(lockoutError.remainingMs / 1_000);
      setLockoutRemainingSec(secs);
      setError(formatLockoutMessage(secs));

      return;
    }

    if (success) {
      setLockoutRemainingSec(0);
      finish();
    } else {
      setError(OnboardingCopy.unlock.error);
    }
  }, [finish]);

  const submitPin = useCallback(
    async (value: string) => {
      if (workingRef.current || lockoutRemainingSec > 0) {
        return;
      }

      workingRef.current = true;
      setIsWorking(true);
      setError(null);

      let success = false;
      let lockoutError: VaultLockoutError | null = null;

      try {
        if (await vaultService.hasVault()) {
          success = await vaultService.unlock(value);
        } else {
          success = await authenticate(OnboardingCopy.unlock.reason);
        }
      } catch (err: unknown) {
        if (err instanceof VaultLockoutError) {
          lockoutError = err;
        } else {
          console.error('[useUnlock] PIN verification failed:', err);
        }
      } finally {
        workingRef.current = false;
        setIsWorking(false);
      }

      if (lockoutError !== null) {
        const secs = Math.ceil(lockoutError.remainingMs / 1_000);
        setLockoutRemainingSec(secs);
        setPin('');
        setError(formatLockoutMessage(secs));

        return;
      }

      if (success) {
        setLockoutRemainingSec(0);
        finish();
      } else {
        setPin('');
        setError(OnboardingCopy.unlock.wrongPin);
      }
    },
    [finish, lockoutRemainingSec]
  );

  useEffect(() => {
    let isMounted = true;

    async function checkBiometrics(): Promise<void> {
      try {
        const available = await isBiometricAvailable();

        if (isMounted) {
          setBiometricAvailable(available);
        }
      } catch (err: unknown) {
        console.warn(
          '[useUnlock] Failed to inspect biometric availability:',
          err instanceof Error ? err.message : String(err)
        );

        if (isMounted) {
          setBiometricAvailable(false);
        }
      }
    }

    void checkBiometrics();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (pin.length === PIN_LENGTH && lockoutRemainingSec === 0) {
      void submitPin(pin);
    }
  }, [pin, lockoutRemainingSec, submitPin]);

  // Auto-prompt biometrics once, when enabled and available.
  useEffect(() => {
    if (showBiometric && !autoBiometricRef.current && lockoutRemainingSec === 0) {
      autoBiometricRef.current = true;
      void unlockWithBiometric();
    }
  }, [showBiometric, lockoutRemainingSec, unlockWithBiometric]);

  const appendDigit = useCallback(
    (digit: string) => {
      if (lockoutRemainingSec > 0) {
        return;
      }

      setError(null);
      setPin((current) => (current.length >= PIN_LENGTH ? current : current + digit));
    },
    [lockoutRemainingSec]
  );

  const removeDigit = useCallback(() => {
    if (lockoutRemainingSec > 0) {
      return;
    }

    setError(null);
    setPin((current) => current.slice(0, -1));
  }, [lockoutRemainingSec]);

  return {
    biometricAvailable: showBiometric,
    pin,
    appendDigit,
    removeDigit,
    unlock: unlockWithBiometric,
    isWorking,
    lockoutRemainingSec,
    error,
  };
}
