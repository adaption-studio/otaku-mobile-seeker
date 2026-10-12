import { ApiError } from '@/services/api/apiError';

import { postRefresh } from './refreshEndpoint';
import { sessionStore } from './sessionStore';

/**
 * Atomic, single-flight token refresh (the "Clem Queue" contract).
 *
 * When several requests receive a 401 at once, only one `/auth/refresh` call is
 * made; every other caller awaits the same promise. On success the rotated
 * tokens are persisted and the new access token is returned. On failure the
 * local session is cleared so the app can route to unlock/onboarding.
 */
let inFlightRefresh: Promise<string> | null = null;

export async function refreshSessionWithQueue(): Promise<string> {
  if (inFlightRefresh !== null) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async (): Promise<string> => {
    const refreshToken = sessionStore.getRefreshToken();

    if (refreshToken === null) {
      throw new ApiError('No refresh token available.', 'unauthorized', 401);
    }

    try {
      const session = await postRefresh(refreshToken);
      await sessionStore.setSession(session);

      return session.accessToken;
    } catch (error: unknown) {
      await sessionStore.clearSession();
      throw error;
    }
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}
