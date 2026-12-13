export type SolanaCluster = 'mainnet' | 'devnet' | 'testnet';

function normalizeSolanaCluster(raw: string | undefined): SolanaCluster {
  if (raw === 'devnet' || raw === 'testnet') {
    return raw;
  }

  return 'mainnet';
}

/**
 * Typed access to public, build-time environment variables (`EXPO_PUBLIC_*`).
 * Metro inlines these at build time and they ship in the bundle, so never place
 * secrets, API keys, or signing material here. Real values live in `.env`
 * (gitignored); see `.env.example`.
 */
export const Env = {
  appEnv: process.env.EXPO_PUBLIC_APP_ENV ?? 'production',
  solanaCluster: normalizeSolanaCluster(process.env.EXPO_PUBLIC_SOLANA_CLUSTER),
  solanaRpcUrl: process.env.EXPO_PUBLIC_SOLANA_RPC_URL ?? '',
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://api.otakufinance.trade',
  walletConnectProjectId: process.env.EXPO_PUBLIC_WALLETCONNECT_PROJECT_ID ?? '',
} as const;
