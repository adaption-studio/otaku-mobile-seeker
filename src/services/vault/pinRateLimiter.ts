import * as SecureStore from 'expo-secure-store';

import { nativeVaultSecurity } from '@/services/security/nativeVaultSecurity';
import { VaultLockoutError } from './types';

export { VaultLockoutError };

const PIN_RATE_LIMIT_KEY = 'otaku.vault.pin.ratelimit.v1';

const HW_SEAL_PREFIX = 'hw1:';

const SECOND_MS = 1_000;

const MINUTE_MS = 60 * SECOND_MS;

type RateLimitState = {
  failedAttempts: number;
  lockoutUntilMs: number;
};

export type FailedAttemptOutcome = {
  failedAttempts: number;
  lockoutMs: number;
};

export function computeLockoutDurationMs(failedAttempts: number): number {
  if (failedAttempts < 5) {
    return 0;
  }

  if (failedAttempts === 5) {
    return 30 * SECOND_MS;
  }

  if (failedAttempts === 6) {
    return MINUTE_MS;
  }

  if (failedAttempts === 7) {
    return 5 * MINUTE_MS;
  }

  if (failedAttempts <= 9) {
    return 15 * MINUTE_MS;
  }

  return 30 * MINUTE_MS;
}

async function readFallbackState(nowMs: number): Promise<RateLimitState> {
  const stored = await SecureStore.getItemAsync(PIN_RATE_LIMIT_KEY);

  if (!stored) {
    return { failedAttempts: 0, lockoutUntilMs: 0 };
  }

  try {
    const raw = stored.startsWith(HW_SEAL_PREFIX)
      ? await nativeVaultSecurity.hardwareOpen(stored)
      : stored;

    // SAFETY: Parsed fields checked immediately below before trusting counters.
    const parsed = JSON.parse(raw) as Partial<RateLimitState>;

    const failedAttempts =
      Number.isInteger(parsed.failedAttempts) && (parsed.failedAttempts ?? 0) >= 0
        ? (parsed.failedAttempts ?? 0)
        : 0;

    const lockoutUntilMs =
      Number.isFinite(parsed.lockoutUntilMs) && (parsed.lockoutUntilMs ?? 0) >= 0
        ? (parsed.lockoutUntilMs ?? 0)
        : 0;

    return { failedAttempts, lockoutUntilMs };
  } catch (err: unknown) {
    console.warn(
      '[PinRateLimiter] Corrupt rate-limit record; enforcing fail-closed cooldown:',
      err instanceof Error ? err.message : String(err)
    );

    return { failedAttempts: 5, lockoutUntilMs: nowMs + 30 * SECOND_MS };
  }
}

async function writeFallbackState(state: RateLimitState): Promise<void> {
  await SecureStore.setItemAsync(PIN_RATE_LIMIT_KEY, JSON.stringify(state));
}

/**
 * Persistent, hardware-enforced exponential PIN brute-force rate limiter.
 * Uses Android `noBackupFilesDir` StrongBox/TEE storage + native KDF gating
 * when `NativeVaultSecurity` is available, with `SecureStore` backing for tests.
 */
export const PinRateLimiter = {
  async getRemainingLockoutMs(nowMs = Date.now()): Promise<number> {
    if (nativeVaultSecurity.isAvailable()) {
      return await nativeVaultSecurity.getPinLockoutRemainingMs();
    }

    const state = await readFallbackState(nowMs);

    return Math.max(0, state.lockoutUntilMs - nowMs);
  },

  async assertNotLockedOut(nowMs = Date.now()): Promise<void> {
    const remainingMs = await this.getRemainingLockoutMs(nowMs);

    if (remainingMs > 0) {
      throw new VaultLockoutError(remainingMs);
    }
  },

  async recordFailedAttempt(nowMs = Date.now()): Promise<FailedAttemptOutcome> {
    if (nativeVaultSecurity.isAvailable()) {
      return await nativeVaultSecurity.recordPinFailure();
    }

    const current = await readFallbackState(nowMs);
    const failedAttempts = current.failedAttempts + 1;
    const lockoutMs = computeLockoutDurationMs(failedAttempts);
    const lockoutUntilMs = lockoutMs > 0 ? nowMs + lockoutMs : 0;

    await writeFallbackState({ failedAttempts, lockoutUntilMs });

    return { failedAttempts, lockoutMs };
  },

  async reset(): Promise<void> {
    if (nativeVaultSecurity.isAvailable()) {
      await nativeVaultSecurity.resetPinFailures();
    }

    await SecureStore.deleteItemAsync(PIN_RATE_LIMIT_KEY);
  },
};
