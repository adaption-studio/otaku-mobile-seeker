import { useCallback, useRef } from 'react';

export type IdempotentCallbackOptions = {
  cooldownMs?: number;
};

export const DEFAULT_CLICK_COOLDOWN_MS = 500;

/**
 * Creates an idempotent executor function.
 *
 * Guarantees:
 * 1. Immediate leading-edge execution on the first call.
 * 2. Dropping rapid accidental duplicate calls within `cooldownMs`.
 * 3. Dropping duplicate calls while an async Promise is in-flight,
 *    ensuring network and RPC actions cannot be fired twice concurrently.
 */
export function createIdempotentHandler<T extends (...args: any[]) => any>(
  callback: T,
  options?: IdempotentCallbackOptions,
): (...args: Parameters<T>) => ReturnType<T> | undefined {
  const cooldownMs = options?.cooldownMs ?? DEFAULT_CLICK_COOLDOWN_MS;

  let isExecuting = false;

  let lastExecuted = 0;

  return (...args: Parameters<T>): ReturnType<T> | undefined => {
    const now = Date.now();

    // If an async request is currently in flight, reject duplicate execution
    if (isExecuting) {
      return undefined;
    }

    // If within cooldown period, reject duplicate rapid clicks
    if (now - lastExecuted < cooldownMs) {
      return undefined;
    }

    lastExecuted = now;

    const result = callback(...args);

    if (result instanceof Promise) {
      isExecuting = true;

      result
        .catch(() => {})
        .finally(() => {
          isExecuting = false;
        });
    }

    return result;
  };
}

/**
 * Standard hook for idempotent click callbacks and async request deduplication.
 *
 * Wraps any callback (sync or async) with leading-edge throttling and in-flight promise locking.
 */
export function useIdempotentCallback<T extends (...args: any[]) => any>(
  callback: T,
  options?: IdempotentCallbackOptions,
): (...args: Parameters<T>) => ReturnType<T> | undefined {
  const cooldownMs = options?.cooldownMs ?? DEFAULT_CLICK_COOLDOWN_MS;

  const isExecutingRef = useRef(false);

  const lastExecutedRef = useRef(0);

  return useCallback(
    (...args: Parameters<T>): ReturnType<T> | undefined => {
      const now = Date.now();

      // If an async request is currently in flight, reject duplicate execution
      if (isExecutingRef.current) {
        return undefined;
      }

      // If within cooldown period, reject duplicate rapid clicks
      if (now - lastExecutedRef.current < cooldownMs) {
        return undefined;
      }

      lastExecutedRef.current = now;

      const result = callback(...args);

      if (result instanceof Promise) {
        isExecutingRef.current = true;

        result
          .catch(() => {})
          .finally(() => {
            isExecutingRef.current = false;
          });
      }

      return result;
    },
    [callback, cooldownMs],
  );
}
