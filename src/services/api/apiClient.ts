import * as Crypto from 'expo-crypto';

import { sessionStore } from '@/services/auth/sessionStore';
import { refreshSessionWithQueue } from '@/services/auth/sessionRefresh';
import { connectivityAdapter } from '@/services/network/connectivityAdapter';
import { retryWithExponentialDelay } from '@/services/network/exponentialRetry';

import { ApiError, isTransientApiError } from './apiError';
import { httpSend, type HttpHeaders, type HttpMethod } from './httpClient';

export type ApiRequestOptions<TResponse, TBody = undefined> = {
  method?: HttpMethod;
  path: string;
  body?: TBody;
  query?: Record<string, string | number | boolean>;
  /** Attach the session bearer token (default: true). */
  auth?: boolean;
  headers?: HttpHeaders;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Stable dedupe key. Auto-generated for mutating methods when omitted. */
  idempotencyKey?: string;
  /** Override the retry policy. Defaults to idempotent methods only. */
  retry?: boolean;
  /** Decodes the raw response body into the endpoint's domain type. */
  parse: (body: string) => TResponse;
};

const MUTATING_METHODS: ReadonlySet<HttpMethod> = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isIdempotent(method: HttpMethod): boolean {
  return method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
}

/** Stable key so a replayed request cannot double-execute server-side. */
export function newIdempotencyKey(): string {
  try {
    return Crypto.randomUUID();
  } catch (cause: unknown) {
    console.warn('[ApiClient] randomUUID unavailable, using fallback key:', cause);

    return `idem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

function buildHeaders(
  input: { headers?: HttpHeaders; idempotencyKey?: string },
  method: HttpMethod,
): HttpHeaders {
  const headers = { ...input.headers };

  if (MUTATING_METHODS.has(method) && headers['Idempotency-Key'] === undefined) {
    headers['Idempotency-Key'] = input.idempotencyKey ?? newIdempotencyKey();
  }

  return headers;
}

/**
 * Authenticated Otaku API boundary.
 *
 * Responsibilities:
 * - Attach the session bearer token.
 * - Single-flight 401 recovery: one refresh, then one automatic retry.
 * - Exponential backoff + jitter for transient failures on idempotent requests.
 * - Fail fast with a typed `offline` error when the device has no connectivity,
 *   so callers can transparently enqueue the mutation for later replay.
 */
export async function request<TResponse, TBody = undefined>(
  options: ApiRequestOptions<TResponse, TBody>,
): Promise<TResponse> {
  const method = options.method ?? 'GET';
  const auth = options.auth ?? true;
  const retryable = options.retry ?? isIdempotent(method);

  if (auth) {
    await sessionStore.ensureLoaded();
  }

  if (!connectivityAdapter.isOnline()) {
    throw new ApiError('You appear to be offline.', 'offline');
  }

  const headers = buildHeaders({ headers: options.headers, idempotencyKey: options.idempotencyKey }, method);
  const serializedBody = options.body === undefined ? undefined : JSON.stringify(options.body);
  let didRefresh = false;

  const runOnce = async (): Promise<TResponse> => {
    const token = auth ? sessionStore.getAccessToken() : null;
    const requestHeaders = { ...headers };

    if (token !== null) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }

    try {
      const response = await httpSend({
        method,
        path: options.path,
        body: serializedBody,
        query: options.query,
        headers: requestHeaders,
        signal: options.signal,
        timeoutMs: options.timeoutMs,
      });

      return options.parse(response.body);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401 && auth && !didRefresh) {
        didRefresh = true;
        const refreshed = await refreshSessionWithQueue();
        headers.Authorization = `Bearer ${refreshed}`;

        return runOnce();
      }

      throw error;
    }
  };

  if (!retryable) {
    return runOnce();
  }

  return retryWithExponentialDelay(runOnce, {
    maxRetries: 2,
    baseDelayMs: 500,
    maxDelayMs: 5_000,
    shouldRetry: (error) => isTransientApiError(error),
  });
}

export const apiClient = { request, newIdempotencyKey };
