import { describe, expect, it, mock } from 'bun:test';

import {
  calculateExponentialRetryDelay,
  retryWithExponentialDelay,
} from '@/services/network/exponentialRetry';

describe('exponentialRetry', () => {
  describe('calculateExponentialRetryDelay', () => {
    it('calculates deterministic delay without jitter', () => {
      expect(calculateExponentialRetryDelay(0, 1000, 30000, false)).toBe(1000);
      expect(calculateExponentialRetryDelay(1, 1000, 30000, false)).toBe(2000);
      expect(calculateExponentialRetryDelay(2, 1000, 30000, false)).toBe(4000);
      expect(calculateExponentialRetryDelay(3, 1000, 30000, false)).toBe(8000);
    });

    it('respects maximum delay cap', () => {
      const maxDelay = 5000;
      expect(calculateExponentialRetryDelay(4, 1000, maxDelay, false)).toBe(5000);
      expect(calculateExponentialRetryDelay(10, 1000, maxDelay, false)).toBe(5000);
    });

    it('adds randomized jitter up to 10%', () => {
      const baseDelay = 1000;
      const delay = calculateExponentialRetryDelay(0, baseDelay, 30000, true);
      expect(delay).toBeGreaterThanOrEqual(1000);
      expect(delay).toBeLessThanOrEqual(1100);
    });
  });

  describe('retryWithExponentialDelay', () => {
    it('resolves immediately when async function succeeds on first attempt', async () => {
      const fn = mock(() => Promise.resolve('ok'));
      const result = await retryWithExponentialDelay(fn, { maxRetries: 3, baseDelayMs: 10 });
      expect(result).toBe('ok');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('retries until success within maxRetries limit', async () => {
      let attempts = 0;

      const fn = mock(async () => {
        attempts++;

        if (attempts < 3) {
          throw new Error('transient network drop');
        }

        return 'success';
      });

      const result = await retryWithExponentialDelay(fn, {
        maxRetries: 3,
        baseDelayMs: 5,
        maxDelayMs: 50,
        jitter: false,
      });

      expect(result).toBe('success');
      expect(attempts).toBe(3);
    });

    it('throws the last error if all retries are exhausted', async () => {
      const fn = mock(() => Promise.reject(new Error('RPC endpoint unavailable')));

      await expect(
        retryWithExponentialDelay(fn, {
          maxRetries: 2,
          baseDelayMs: 5,
          maxDelayMs: 20,
          jitter: false,
        }),
      ).rejects.toThrow('RPC endpoint unavailable');

      expect(fn).toHaveBeenCalledTimes(3); // 1 initial + 2 retries
    });

    it('aborts immediately when shouldRetry returns false', async () => {
      const fn = mock(() => Promise.reject(new Error('401 Unauthorized')));

      await expect(
        retryWithExponentialDelay(fn, {
          maxRetries: 5,
          baseDelayMs: 5,
          shouldRetry: (error) => !(error instanceof Error && error.message.includes('401')),
        }),
      ).rejects.toThrow('401 Unauthorized');

      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('supports configured options', async () => {
      const fn = mock(() => Promise.resolve(42));

      const result = await retryWithExponentialDelay(fn, {
        maxRetries: 2,
        baseDelayMs: 5,
        maxDelayMs: 20,
        jitter: false,
      });

      expect(result).toBe(42);
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });
});
