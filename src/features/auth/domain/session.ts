import type { SessionTokens } from '@/services/auth/sessionStore';

/** Pure session predicates — no React, no I/O. */

/** True when a session is missing or its access token is expired (with optional skew). */
export function isSessionExpired(session: SessionTokens | null, skewMs = 0): boolean {
  if (session === null) {
    return true;
  }

  return Date.now() >= session.expiresAt - skewMs;
}

/** Milliseconds until the access token expires (0 when already expired). */
export function millisUntilExpiry(session: SessionTokens, now = Date.now()): number {
  return Math.max(0, session.expiresAt - now);
}
