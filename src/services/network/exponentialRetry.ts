/**
 * Exponential backoff and retry framework for robust network and RPC operations.
 *
 * Provides jitter calculation to prevent thundering herd problems on Solana RPCs,
 * custom error inspection to abort early on non-transient failures, and strictly
 * typed error escalation.
 */

export interface ExponentialRetryOptions {
  /** Maximum number of retry attempts before giving up (default: 3) */
  maxRetries?: number;

  /** Initial delay in milliseconds for attempt 0 (default: 1000) */
  baseDelayMs?: number;

  /** Maximum delay cap in milliseconds (default: 30000) */
  maxDelayMs?: number;

  /** Whether to add up to 10% randomized jitter (default: true) */
  jitter?: boolean;

  /** Optional predicate to determine if a specific error is retryable */
  shouldRetry?: (error: Error, attempt: number) => boolean;

  /** Optional callback fired on each retry attempt */
  onRetry?: (attempt: number, error: Error, delayMs: number) => void;
}

/**
 * Calculates delay for exponential backoff with optional jitter and max delay cap.
 */
export function calculateExponentialRetryDelay(
  retryCount: number,
  baseDelay: number = 1000,
  maxDelay: number = 30000,
  jitter: boolean = false,
): number {
  let delay = baseDelay * Math.pow(2, retryCount);

  if (delay > maxDelay) {
    delay = maxDelay;
  }

  if (jitter) {
    // Add up to 10% random jitter
    const jitterAmount = delay * 0.1 * Math.random();

    delay += jitterAmount;
  }

  return Math.round(delay);
}

/**
 * Retries an async function with exponential backoff and jitter.
 */
export async function retryWithExponentialDelay<T>(
  asyncFn: () => Promise<T>,
  options: ExponentialRetryOptions = {},
): Promise<T> {
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 1000;
  const maxDelayMs = options.maxDelayMs ?? 30000;
  const useJitter = options.jitter ?? true;
  const shouldRetry = options.shouldRetry ?? (() => true);
  const onRetry = options.onRetry;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await asyncFn();
    } catch (error: unknown) {
      const errorInstance =
        error instanceof Error ? error : new Error(String(error));

      lastError = errorInstance;

      // If this was the last attempt, stop
      if (attempt >= maxRetries) {
        break;
      }

      // Check if error is retryable
      if (!shouldRetry(errorInstance, attempt)) {
        break;
      }

      // Calculate and wait for exponential backoff delay
      const delay = calculateExponentialRetryDelay(
        attempt,
        baseDelayMs,
        maxDelayMs,
        useJitter,
      );

      onRetry?.(attempt, errorInstance, delay);

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  // Escalate failure with zero silent suppression
  if (lastError !== null) {
    throw lastError;
  }

  throw new Error('Operation failed with unknown error after retries');
}
