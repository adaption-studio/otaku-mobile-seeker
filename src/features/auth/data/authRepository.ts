import { authApi, type AuthResult, type WalletProfile } from '@/services/auth/authApi';
import { registerSessionReauthenticator } from '@/services/auth/sessionRefresh';
import { sessionStore, type SessionTokens } from '@/services/auth/sessionStore';
import { ApiError, isTransientApiError } from '@/services/api/apiError';
import { Endpoints } from '@/services/api/endpoints';
import { requestQueue } from '@/services/queue/requestQueue';
import { resolveUserAvatarUri } from '@/services/profile/defaultAvatars';
import { profileRepository } from '@/services/profile/profileRepository';
import { seekerConnectService } from '@/services/seeker';
import { getPrimaryPublicKey, signAuthChallenge } from '@/services/wallet/signingService';
import { walletAccountService } from '@/services/wallet/walletAccountService';

export type EstablishSessionResult = {
  session: SessionTokens;
  profile: WalletProfile | null;
  isNewUser: boolean;
};

/** Backend machine code returned when verifying an as-yet-unregistered wallet. */
const WALLET_NOT_FOUND = 'WALLET_NOT_FOUND';

/**
 * Wallet-session repository.
 *
 * Orchestrates the challenge → sign → verify/register flow, persists the issued
 * tokens, and keeps offline logout intent in the request queue for replay.
 */
export const authRepository = {
  async loadSession(): Promise<SessionTokens | null> {
    await sessionStore.ensureLoaded();

    return sessionStore.getSession();
  },

  getAccessToken(): string | null {
    return sessionStore.getAccessToken();
  },

  getRefreshToken(): string | null {
    return sessionStore.getRefreshToken();
  },

  /**
   * 1-tap Seeker Connect SIWS flow: requests canonical SIWS payload from the
   * backend, prompts Seeker Seed Vault `signIn`, verifies proof server-side,
   * and stores issued session + profile.
   */
  async establishSeekerSiwsSession(): Promise<EstablishSessionResult> {
    const siwsPayload = await authApi.requestSiwsChallenge();
    const proof = await seekerConnectService.signInAndActivateAccount(siwsPayload);

    const result = await authApi.verifySiwsSignIn({
      publicKey: proof.address,
      signedMessageBase64: proof.signedMessageBase64,
      signature: proof.signatureBase58,
      nonce: siwsPayload.nonce,
    });

    await sessionStore.setSession(result.session);

    if (result.profile !== null) {
      profileRepository.set({
        username: result.profile.username,
        displayName: result.profile.displayName,
        avatarUrl: resolveUserAvatarUri(result.profile.avatarUrl, proof.address),
      });
    } else {
      const existing = profileRepository.get();

      profileRepository.set({
        username: existing?.username ?? proof.address.slice(0, 6),
        displayName: existing?.displayName ?? null,
        avatarUrl: resolveUserAvatarUri(existing?.avatarUrl, proof.address),
      });
    }

    return { session: result.session, profile: result.profile, isNewUser: false };
  },

  /**
   * Signs in an existing wallet session, or registers a first-time wallet when
   * `isNewUser` is true. Requires an unlocked vault (or connected Seeker wallet).
   */
  async establishSession({ isNewUser = false }: { isNewUser?: boolean } = {}): Promise<EstablishSessionResult> {
    const publicKey = await getPrimaryPublicKey();

    if (publicKey === null) {
      if (walletAccountService.isSeekerConnectMode()) {
        return await this.establishSeekerSiwsSession();
      }

      throw new Error('[AuthRepository] The wallet must be unlocked to authenticate.');
    }

    const requestProof = async () => {
      const challenge = await authApi.requestChallenge(publicKey);
      const signature = await signAuthChallenge(challenge.message);

      return { publicKey, signature, nonce: challenge.nonce };
    };

    let proof = await requestProof();
    let result: AuthResult;

    try {
      result = isNewUser ? await authApi.registerWallet(proof) : await authApi.verifySignature(proof);
    } catch (cause) {
      // A returning wallet the server has never seen is registered instead.
      // The verify above consumed the single-use nonce, so a fresh challenge is
      // required before registering (reusing it yields INVALID_NONCE).
      if (!isNewUser && cause instanceof ApiError && cause.serverCode === WALLET_NOT_FOUND) {
        proof = await requestProof();
        result = await authApi.registerWallet(proof);
      } else {
        throw cause;
      }
    }

    await sessionStore.setSession(result.session);

    if (result.profile !== null) {
      profileRepository.set({
        username: result.profile.username,
        displayName: result.profile.displayName,
        avatarUrl: resolveUserAvatarUri(result.profile.avatarUrl, publicKey),
      });
    } else {
      const existing = profileRepository.get();

      profileRepository.set({
        username: existing?.username ?? publicKey.slice(0, 6),
        displayName: existing?.displayName ?? null,
        avatarUrl: resolveUserAvatarUri(existing?.avatarUrl, publicKey),
      });
    }

    return { session: result.session, profile: result.profile, isNewUser };
  },

  /** Clears the local session and best-effort logs out on the server. */
  async signOut(): Promise<void> {
    const refreshToken = sessionStore.getRefreshToken();

    await sessionStore.clearSession();
    profileRepository.clear();

    if (refreshToken === null) {
      return;
    }

    try {
      await authApi.logout(refreshToken);
    } catch (cause: unknown) {
      if (isTransientApiError(cause) || (cause instanceof ApiError && cause.code === 'offline')) {
        requestQueue.enqueue({
          kind: 'auth.logout',
          method: 'POST',
          path: Endpoints.auth.logout,
          body: { refreshToken },
        });

        return;
      }

      console.warn('[AuthRepository] Logout request failed:', cause);
    }
  },

  /** Permanently deletes the account. Requires connectivity. */
  async deleteAccount(): Promise<void> {
    const refreshToken = sessionStore.getRefreshToken();

    if (refreshToken === null) {
      throw new Error('[AuthRepository] No session to delete.');
    }

    await authApi.deleteAccount(refreshToken);
    await sessionStore.clearSession();
    profileRepository.clear();
  },
};

registerSessionReauthenticator(async () => {
  const result = await authRepository.establishSession({ isNewUser: true });

  return result.session.accessToken;
});
