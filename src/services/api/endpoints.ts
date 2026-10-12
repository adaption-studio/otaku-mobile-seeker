/**
 * Otaku backend endpoint paths (extracted from the legacy app contract).
 *
 * Auth endpoints implement wallet-keyless sessions: the client proves ownership
 * of a Solana public key by signing a server-issued challenge, then receives a
 * short-lived access token plus a rotating refresh token.
 */
export const Endpoints = {
  auth: {
    /** Request a signing nonce for a public key. */
    challenge: '/api/v1/auth/challenge',
    /** Verify the signed nonce and issue session tokens (returning user). */
    verify: '/api/v1/auth/verify',
    /** First-time registration; same proof, creates the wallet profile. */
    register: '/api/v1/wallet/register',
    /** Rotate an expired access token using a refresh token. */
    refresh: '/api/v1/auth/refresh',
    /** Blacklist the current refresh token. */
    logout: '/api/v1/auth/logout',
    /** Permanently delete the account and all server-side data. */
    deleteAccount: '/api/v1/auth/delete-account',
  },
  push: {
    /** Register an Expo push token for the authenticated wallet. */
    register: '/api/v1/push/register',
    /** Remove an Expo push token for the authenticated wallet. */
    unregister: '/api/v1/push/unregister',
  },
  wallet: {
    /** Resolve the backend-proxied Solana RPC URL (authenticated). */
    rpcUrl: '/api/v1/wallet/rpc-url',
    /** Resolve a Solana domain (e.g. `.sol`) to a public key (authenticated). */
    resolveDomain: '/api/v1/wallet/resolve-domain',
  },
} as const;
