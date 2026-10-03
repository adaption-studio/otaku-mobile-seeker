import { Env } from './environment';

/**
 * Solana connection configuration. Kept declarative here; the actual RPC client
 * lives in `src/services/solana` and is created lazily so no network work runs
 * during startup.
 */
export const SolanaConfig = {
  cluster: Env.solanaCluster,
  rpcUrl: Env.solanaRpcUrl,
} as const;
