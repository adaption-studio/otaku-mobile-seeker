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
    /** Enriched transaction history (authenticated). */
    transactions: '/api/v1/wallet/transactions',
  },
  dapps: {
    /** Tiered explore feed (preferred, geo, global). */
    explore: '/api/v1/dapps/explore',
    /** Catalog list with search and categories. */
    list: '/api/v1/dapps/list',
    /** All available dApp categories. */
    categories: '/api/v1/dapps/categories',
    /** Record dApp visit for ranking analytics (fire-and-forget). */
    visit: '/api/v1/dapps/visit',
  },
  prediction: {
    /** Panta prediction markets list. */
    markets: '/api/v1/prediction-markets',
    /** Active user prediction positions. */
    positions: '/api/v1/prediction-markets/positions',
    /** Quote order for prediction outcome. */
    quote: '/api/v1/prediction-markets/orders/quote',
    /** Build unsigned Solana transaction for prediction order. */
    build: '/api/v1/prediction-markets/orders/build',
    /** Submit signed prediction order. */
    submit: '/api/v1/prediction-markets/orders/submit',
  },
  portfolio: {
    /** Unified wallet portfolio: tokens, collectibles, totals (authenticated). */
    get: '/api/v1/portfolio',
    /** 7-day balance history series (authenticated). */
    balanceHistory: '/api/v1/portfolio/balance-history',
  },
  token: {
    /** Jupiter swap quote (authenticated). */
    quote: '/api/v1/token/quote',
    /** Build an unsigned swap transaction from a quote (authenticated). */
    swap: '/api/v1/token/swap',
    /** Submit a signed transaction (swap or transfer) for broadcast (authenticated). */
    submit: '/api/v1/token/submit-transaction',
  },
} as const;
