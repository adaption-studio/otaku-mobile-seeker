import { Env } from '@/config/environment';

import { ApiError, codeFromStatus } from './apiError';

export type HttpMethod = 'GET' | 'HEAD' | 'OPTIONS' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Explicit header contract — avoids an open string dictionary. */
export interface HttpHeaders {
  Accept?: string;
  Authorization?: string;
  'Content-Type'?: string;
  'Idempotency-Key'?: string;
}

export type HttpRequest = {
  method: HttpMethod;
  path: string;
  body?: string;
  query?: Record<string, string | number | boolean>;
  headers?: HttpHeaders;
  signal?: AbortSignal;
  timeoutMs?: number;
};

export type HttpResponse = {
  status: number;
  /** Raw response body. Callers decode it with `parseJsonBody<T>`. */
  body: string;
};

/** Structured fields extracted from a backend error envelope. */
export interface ParsedApiError {
  message: string;
  serverCode: string | null;
  requestId: string | null;
}

interface ErrorEnvelope {
  error?: string;
  message?: string;
  code?: string;
  requestId?: string;
}

const DEFAULT_TIMEOUT_MS = 15_000;

function buildUrl(path: string, query: HttpRequest['query']): string {
  const base = `${Env.apiBaseUrl}${path}`;

  if (query === undefined) {
    return base;
  }

  const params = new URLSearchParams();

  for (const entry of Object.entries(query)) {
    params.set(entry[0], String(entry[1]));
  }

  return `${base}?${params.toString()}`;
}

/**
 * Extracts a message + machine code from the backend error envelope. Falls back
 * to a generic message when the body is absent or not in the expected shape.
 */
export function parseErrorEnvelope(body: string): ParsedApiError {
  if (body.length === 0) {
    return { message: 'Request failed', serverCode: null, requestId: null };
  }

  try {
    // SAFETY: the Otaku backend error envelope is the sole producer of these fields.
    const envelope = JSON.parse(body) as ErrorEnvelope;

    return {
      message: envelope.error ?? envelope.message ?? 'Request failed',
      serverCode: envelope.code ?? null,
      requestId: envelope.requestId ?? null,
    };
  } catch (cause: unknown) {
    console.warn('[HttpClient] Could not decode error envelope:', cause);

    return { message: 'Request failed', serverCode: null, requestId: null };
  }
}

/**
 * Low-level HTTP boundary. Returns the raw status + body for every successful
 * response and throws a typed `ApiError` for any non-2xx response. Throws only
 * on transport failures: timeout, network error, or an aborted request.
 */
export async function httpSend(request: HttpRequest): Promise<HttpResponse> {
  const controller = new AbortController();
  const timeoutMs = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  // Chain an external abort signal (caller cancellation) into our controller.
  if (request.signal !== undefined) {
    if (request.signal.aborted) {
      controller.abort();
    } else {
      request.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  const headers = { Accept: 'application/json', ...request.headers };

  if (request.body !== undefined && headers['Content-Type'] === undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let response: Response;

  try {
    response = await fetch(buildUrl(request.path, request.query), {
      method: request.method,
      headers,
      body: request.body,
      signal: controller.signal,
    });
  } catch (cause: unknown) {
    if (controller.signal.aborted && request.signal?.aborted !== true) {
      throw new ApiError('The request timed out.', 'timeout', 0, null, cause);
    }

    throw new ApiError('Network request failed.', 'network', 0, null, cause);
  } finally {
    clearTimeout(timeout);
  }

  const body = await response.text();

  if (!response.ok) {
    const parsed = parseErrorEnvelope(body);

    throw new ApiError(
      parsed.message,
      codeFromStatus(response.status),
      response.status,
      parsed.requestId,
      undefined,
      parsed.serverCode,
    );
  }

  return { status: response.status, body };
}
