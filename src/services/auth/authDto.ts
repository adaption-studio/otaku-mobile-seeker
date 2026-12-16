import { ApiError } from '@/services/api/apiError';

import type { SessionTokens } from './sessionStore';

/**
 * Domain shapes + envelope contracts for the auth endpoints. The backend returns
 * camelCase tokens directly; these interfaces are the sole decode contract used
 * with `parseJsonBody<AuthResponseEnvelope>`.
 */
export type AuthChallenge = {
  nonce: string;
  timestamp: number;
  expiresAt: string;
  message: string;
};

export type WalletProfile = {
  id: string;
  publicKey: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type VerifyProof = {
  publicKey: string;
  signature: string;
  nonce: string;
};

export type SiwsChallenge = {
  domain: string;
  statement: string;
  uri: string;
  version: string;
  chainId: string;
  nonce: string;
  issuedAt: string;
  expirationTime: string;
};

export type SiwsVerifyProof = {
  publicKey: string;
  signedMessageBase64: string;
  signature: string;
  nonce: string;
};

export type AuthResult = {
  session: SessionTokens;
  profile: WalletProfile | null;
};

/** Raw `challenge` payload inside the challenge response envelope. */
export interface ChallengePayload {
  nonce?: string;
  timestamp?: number;
  expiresAt?: string;
  message?: string;
}

/** Raw `wallet` payload inside the verify/register response envelope. */
export interface WalletPayload {
  id?: string;
  publicKey?: string;
  username?: string;
  displayName?: string;
  avatarUrl?: string;
}

/** Single envelope used by challenge, verify, register, and refresh responses. */
export interface AuthResponseEnvelope {
  success?: boolean;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  challenge?: ChallengePayload;
  siwsPayload?: Partial<SiwsChallenge>;
  wallet?: WalletPayload;
  error?: string;
  message?: string;
  code?: string;
  requestId?: string;
}

function assertSuccess(envelope: AuthResponseEnvelope, fallbackMessage: string): void {
  if (envelope.success === false) {
    throw new ApiError(
      envelope.error ?? envelope.message ?? fallbackMessage,
      'unknown',
      0,
      envelope.requestId ?? null,
      undefined,
      envelope.code ?? null,
    );
  }
}

function readWalletProfile(wallet: WalletPayload | undefined): WalletProfile | null {
  if (wallet === undefined || wallet.id === undefined || wallet.publicKey === undefined) {
    return null;
  }

  return {
    id: wallet.id,
    publicKey: wallet.publicKey,
    username: wallet.username ?? 'unknown',
    displayName: wallet.displayName ?? null,
    avatarUrl: wallet.avatarUrl ?? null,
  };
}

function readSession(envelope: AuthResponseEnvelope, fallbackMessage: string): SessionTokens {
  assertSuccess(envelope, fallbackMessage);

  const { accessToken, refreshToken } = envelope;

  if (accessToken === undefined || refreshToken === undefined) {
    throw new ApiError('The server did not return session tokens.', 'unknown', 0, null, undefined, envelope.code ?? null);
  }

  return {
    accessToken,
    refreshToken,
    expiresAt: Date.now() + (envelope.expiresIn ?? 900) * 1000,
  };
}

export function parseChallenge(envelope: AuthResponseEnvelope): AuthChallenge {
  assertSuccess(envelope, 'Challenge request failed.');

  const challenge = envelope.challenge;

  if (challenge === undefined || challenge.nonce === undefined || challenge.timestamp === undefined) {
    throw new ApiError('The server returned a malformed challenge.', 'unknown');
  }

  return {
    nonce: challenge.nonce,
    timestamp: challenge.timestamp,
    expiresAt: challenge.expiresAt ?? '',
    message: challenge.message ?? '',
  };
}

export function parseSiwsChallenge(envelope: AuthResponseEnvelope): SiwsChallenge {
  assertSuccess(envelope, 'SIWS challenge request failed.');

  const payload = envelope.siwsPayload;

  if (
    payload === undefined ||
    !payload.domain ||
    !payload.statement ||
    !payload.uri ||
    !payload.version ||
    !payload.chainId ||
    !payload.nonce ||
    !payload.issuedAt ||
    !payload.expirationTime
  ) {
    throw new ApiError('The server returned a malformed SIWS challenge.', 'unknown');
  }

  return {
    domain: payload.domain,
    statement: payload.statement,
    uri: payload.uri,
    version: payload.version,
    chainId: payload.chainId,
    nonce: payload.nonce,
    issuedAt: payload.issuedAt,
    expirationTime: payload.expirationTime,
  };
}

export function parseAuthResult(envelope: AuthResponseEnvelope): AuthResult {
  return {
    session: readSession(envelope, 'Verification failed.'),
    profile: readWalletProfile(envelope.wallet),
  };
}

export function parseRefreshedSession(envelope: AuthResponseEnvelope): SessionTokens {
  return readSession(envelope, 'Token refresh failed.');
}
