import { ApiError } from '@/services/api/apiError';

import { postRefresh } from './refreshEndpoint';
import { sessionStore } from './sessionStore';

/**
 * Atomic, single-flight token refresh (the "Clem Queue" contract).
 *
 * When several requests receive a 401 at once, only one refresh/re-auth call is
 * made; every other caller awaits the same promise:
 * 1. Ensures persisted tokens are loaded from SecureStore.
 * 2. If a refresh token is present, rotates via `POST /api/v1/auth/refresh`.
 * 3. If no refresh token is stored or rotation fails (e.g. expired/revoked
 *    refresh token), automatically falls back to silent SIWS re-authentication
 *    using the unlocked wallet vault so the user is never stuck with
 *    "No refresh token available." after unlocking.
 */
type SessionReauthenticator = () => Promise<string>;

let inFlightRefresh: Promise<string> | null = null;

let registeredReauthenticator: SessionReauthenticator | null = null;

/** Registers the wallet SIWS re-authenticator (injected by `authRepository`). */
export function registerSessionReauthenticator(reauthenticator: SessionReauthenticator): void {
  registeredReauthenticator = reauthenticator;
}

async function tryReauthenticateWithWallet(originalError: Error): Promise<string> {
  if (registeredReauthenticator === null) {
    throw originalError;
  }

  try {
    return await registeredReauthenticator();
  } catch (reauthError) {
    console.warn('[SessionRefresh] Silent wallet re-authentication failed:', reauthError);
    throw originalError;
  }
}

export async function refreshSessionWithQueue(): Promise<string> {
  if (inFlightRefresh !== null) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async (): Promise<string> => {
    await sessionStore.ensureLoaded();

    const refreshToken = sessionStore.getRefreshToken();

    if (refreshToken === null) {
      return await tryReauthenticateWithWallet(
        new ApiError('No refresh token available.', 'unauthorized', 401),
      );
    }

    try {
      const session = await postRefresh(refreshToken);

      await sessionStore.setSession(session);

      return session.accessToken;
    } catch (error) {
      console.warn('[SessionRefresh] Refresh token rotation failed; attempting SIWS recovery:', error);
      await sessionStore.clearSession();

      const fallbackError =
        error instanceof Error
          ? error
          : new ApiError('Session refresh failed.', 'unauthorized', 401);

      return await tryReauthenticateWithWallet(fallbackError);
    }
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}
