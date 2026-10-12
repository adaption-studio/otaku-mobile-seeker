/**
 * Typed API error taxonomy shared by every Otaku backend boundary.
 *
 * The code is what callers branch on (never the message), matching the
 * machine-readable `code` field the backend returns in its error envelope.
 */
export type ApiErrorCode =
  | 'offline'
  | 'timeout'
  | 'network'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'rate_limited'
  | 'validation'
  | 'server'
  | 'unknown';

/** Maps an HTTP status to a stable error code. 5xx and anything else → server/unknown. */
export function codeFromStatus(status: number): ApiErrorCode {
  switch (status) {
    case 400:
      return 'validation';
    case 401:
      return 'unauthorized';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 429:
      return 'rate_limited';
    default:
      return status >= 500 ? 'server' : 'unknown';
  }
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  /** Raw machine code from the backend envelope (e.g. `INVALID_SIGNATURE`), when present. */
  readonly serverCode: string | null;
  readonly status: number;
  readonly requestId: string | null;
  override readonly cause?: unknown;

  constructor(
    message: string,
    code: ApiErrorCode,
    status = 0,
    requestId: string | null = null,
    cause?: unknown,
    serverCode: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.serverCode = serverCode;
    this.status = status;
    this.requestId = requestId;
    this.cause = cause;
  }
}

/** True when the error is a transient transport failure that is safe to retry/queue. */
export function isTransientApiError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    (error.code === 'offline' || error.code === 'timeout' || error.code === 'network' || error.code === 'server')
  );
}
