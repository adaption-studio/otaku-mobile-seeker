/**
 * Typed access to public, build-time environment variables (`EXPO_PUBLIC_*`).
 * Metro inlines these at build time and they ship in the bundle, so never place
 * secrets, API keys, or signing material here. Real values live in `.env`
 * (gitignored); see `.env.example`.
 */
export const Env = {
  appEnv: process.env.EXPO_PUBLIC_APP_ENV ?? 'production',
  solanaCluster: process.env.EXPO_PUBLIC_SOLANA_CLUSTER ?? 'mainnet-beta',
  solanaRpcUrl: process.env.EXPO_PUBLIC_SOLANA_RPC_URL ?? '',
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://api.otakufinance.trade',
} as const;
