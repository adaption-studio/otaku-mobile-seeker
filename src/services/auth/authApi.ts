import { Env } from '@/config/environment';

/**
 * Auth API (wallet-key authentication), matching the existing backend.
 *
 * Flow: POST /api/v1/auth/challenge -> sign `message` with the wallet key ->
 * POST /api/v1/wallet/register (first time) or /api/v1/auth/verify.
 *
 * Signing must go through Seed Vault message signing (not implemented in the
 * native module yet); these functions cover the HTTP contract only.
 */

export type AuthChallenge = {
  nonce: string;
  timestamp: number;
  expiresAt: number;
  message: string;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

export type WalletProfile = {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string | null;
};

export type AuthSignaturePayload = {
  publicKey: string;
  signature: string;
  nonce: string;
};

type ApiError = { error?: string; message?: string };

type ChallengeResponse = { success: boolean; challenge: AuthChallenge };

type VerifyResponse = {
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  wallet?: WalletProfile;
};

async function post<T, TBody>(path: string, payload: TBody): Promise<T> {
  const response = await fetch(`${Env.apiBaseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });

  // SAFETY: every Otaku API response (success or error) is JSON.
  const data = (await response.json()) as T & ApiError;

  if (!response.ok) {
    throw new Error(data.error ?? data.message ?? 'Request failed.');
  }

  return data;
}

function toSession(dto: VerifyResponse): AuthSession | null {
  if (dto.accessToken === undefined || dto.refreshToken === undefined) {
    return null;
  }

  return {
    accessToken: dto.accessToken,
    refreshToken: dto.refreshToken,
    expiresIn: dto.expiresIn ?? 900,
  };
}

export async function requestChallenge(publicKey: string): Promise<AuthChallenge> {
  const response = await post<ChallengeResponse, { publicKey: string }>('/api/v1/auth/challenge', { publicKey });

  return response.challenge;
}

export async function verifySignature(payload: AuthSignaturePayload) {
  const dto = await post<VerifyResponse, AuthSignaturePayload>('/api/v1/auth/verify', payload);

  return { session: toSession(dto), profile: dto.wallet ?? null };
}

export async function registerWallet(payload: AuthSignaturePayload) {
  const dto = await post<VerifyResponse, AuthSignaturePayload>('/api/v1/wallet/register', payload);

  return { session: toSession(dto), profile: dto.wallet ?? null };
}

export async function refreshAccessToken(refreshToken: string): Promise<AuthSession | null> {
  const dto = await post<VerifyResponse, { refreshToken: string }>('/api/v1/auth/refresh', { refreshToken });

  return toSession(dto);
}

export async function logout(refreshToken: string): Promise<void> {
  await post<{ success: boolean }, { refreshToken: string }>('/api/v1/auth/logout', { refreshToken });
}
