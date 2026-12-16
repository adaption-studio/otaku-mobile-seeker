import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { httpSend } from '@/services/api/httpClient';
import { ignoreResponse, parseJsonBody } from '@/services/api/json';

import {
  parseAuthResult,
  parseChallenge,
  parseSiwsChallenge,
  type AuthChallenge,
  type AuthResponseEnvelope,
  type AuthResult,
  type SiwsChallenge,
  type SiwsVerifyProof,
  type VerifyProof,
} from './authDto';
import { postRefresh } from './refreshEndpoint';
import type { SessionTokens } from './sessionStore';

/**
 * Typed auth endpoint surface. Every response is decoded at the HTTP boundary
 * before it reaches callers.
 *
 * Flow (wallet-keyless sessions):
 *   challenge(publicKey) → sign(message) → verify | register(proof) → tokens
 */
export const authApi = {
  /** POST /api/v1/auth/challenge — request a signing nonce (public). */
  async requestChallenge(publicKey: string): Promise<AuthChallenge> {
    const response = await httpSend({
      method: 'POST',
      path: Endpoints.auth.challenge,
      body: JSON.stringify({ publicKey }),
    });

    return parseChallenge(parseJsonBody<AuthResponseEnvelope>(response.body));
  },

  /** POST /api/v1/auth/verify — prove ownership, receive tokens (public). */
  async verifySignature(proof: VerifyProof): Promise<AuthResult> {
    const response = await httpSend({
      method: 'POST',
      path: Endpoints.auth.verify,
      body: JSON.stringify(proof),
    });

    return parseAuthResult(parseJsonBody<AuthResponseEnvelope>(response.body));
  },

  /** POST /api/v1/auth/siws/challenge — request canonical SIWS payload for 1-tap Seeker Connect. */
  async requestSiwsChallenge(): Promise<SiwsChallenge> {
    const response = await httpSend({
      method: 'POST',
      path: Endpoints.auth.siwsChallenge,
    });

    return parseSiwsChallenge(parseJsonBody<AuthResponseEnvelope>(response.body));
  },

  /** POST /api/v1/auth/siws/verify — verify canonical SIWS signature & issue session tokens. */
  async verifySiwsSignIn(proof: SiwsVerifyProof): Promise<AuthResult> {
    const response = await httpSend({
      method: 'POST',
      path: Endpoints.auth.siwsVerify,
      body: JSON.stringify(proof),
    });

    return parseAuthResult(parseJsonBody<AuthResponseEnvelope>(response.body));
  },

  /** POST /api/v1/wallet/register — first-time registration (public). */
  async registerWallet(proof: VerifyProof): Promise<AuthResult> {
    const response = await httpSend({
      method: 'POST',
      path: Endpoints.auth.register,
      body: JSON.stringify(proof),
    });

    return parseAuthResult(parseJsonBody<AuthResponseEnvelope>(response.body));
  },

  /** POST /api/v1/auth/refresh — rotate tokens (public, uses refresh token only). */
  refreshAccessToken(refreshToken: string): Promise<SessionTokens> {
    return postRefresh(refreshToken);
  },

  /** POST /api/v1/auth/logout — blacklist the refresh token (authenticated). */
  async logout(refreshToken: string): Promise<void> {
    await apiClient.request<void, { refreshToken: string }>({
      method: 'POST',
      path: Endpoints.auth.logout,
      body: { refreshToken },
      auth: true,
      retry: false,
      parse: ignoreResponse,
    });
  },

  /** DELETE /api/v1/auth/delete-account — permanently delete the account (authenticated). */
  async deleteAccount(refreshToken: string): Promise<void> {
    await apiClient.request<void, { refreshToken: string }>({
      method: 'DELETE',
      path: Endpoints.auth.deleteAccount,
      body: { refreshToken },
      auth: true,
      retry: false,
      parse: ignoreResponse,
    });
  },
};

export type { AuthChallenge, AuthResult, SiwsChallenge, SiwsVerifyProof, VerifyProof, WalletProfile } from './authDto';

export type { SessionTokens } from './sessionStore';
