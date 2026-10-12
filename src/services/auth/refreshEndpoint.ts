import { Endpoints } from '@/services/api/endpoints';
import { httpSend } from '@/services/api/httpClient';
import { parseJsonBody } from '@/services/api/json';

import { parseRefreshedSession, type AuthResponseEnvelope } from './authDto';
import type { SessionTokens } from './sessionStore';

/**
 * Raw `POST /api/v1/auth/refresh` call. Kept dependency-free (no API client, no
 * session store) so the refresh queue and the public auth API can both use it
 * without creating an import cycle.
 */
export async function postRefresh(refreshToken: string): Promise<SessionTokens> {
  const response = await httpSend({
    method: 'POST',
    path: Endpoints.auth.refresh,
    body: JSON.stringify({ refreshToken }),
  });

  return parseRefreshedSession(parseJsonBody<AuthResponseEnvelope>(response.body));
}
