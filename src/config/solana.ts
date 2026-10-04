import { Env } from './environment';

/**
 * Solana connection configuration. Kept declarative here; the actual RPC client
 * lives in `src/services/solana` and is created lazily so no network work runs
 * during startup.
 *
 * The RPC URL may include a provider API key; it is client-visible, so keep the
 * key in `.env` (gitignored) and rotate/proxy it server-side for production.
 */
export const SolanaConfig = {
  cluster: Env.solanaCluster,
  rpcUrl: Env.solanaRpcUrl,
} as const;
