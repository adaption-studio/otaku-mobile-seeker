/**
 * Typed access to public, build-time environment variables (`EXPO_PUBLIC_*`).
 * Metro inlines these at build time and they ship in the bundle, so never place
 * secrets, API keys, or signing material here.
 */
export const Env = {
  solanaCluster: process.env.EXPO_PUBLIC_SOLANA_CLUSTER ?? 'mainnet-beta',
  solanaRpcUrl: process.env.EXPO_PUBLIC_SOLANA_RPC_URL ?? '',
  appEnv: process.env.EXPO_PUBLIC_APP_ENV ?? 'development',
  /** Base URL of the referral API. Empty disables server validation (format-only). */
  referralApiUrl: process.env.EXPO_PUBLIC_REFERRAL_API_URL ?? '',
} as const;
