import { Env } from '@/config/environment';
import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

/**
 * Resolves the Solana RPC URL, preferring the backend-proxied gateway
 * (`GET /api/v1/wallet/rpc-url`, authenticated) exactly like the legacy app.
 *
 * The resolved URL is cached for 5 minutes and shared across callers; a single
 * in-flight request prevents a thundering herd. If the backend is unreachable,
 * the build-time `EXPO_PUBLIC_SOLANA_RPC_URL` is used as a fallback.
 */
interface RpcUrlEnvelope {
  success?: boolean;
  rpcUrl?: string;
}

const RPC_URL_TTL_MS = 5 * 60 * 1000;

let cachedRpcUrl: string | null = null;

let cachedAt = 0;

let inFlight: Promise<string> | null = null;

async function resolveFromBackend(): Promise<string> {
  const envelope = await apiClient.request<RpcUrlEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.wallet.rpcUrl,
    auth: true,
    parse: parseJsonBody<RpcUrlEnvelope>,
  });

  if (envelope.rpcUrl === undefined || envelope.rpcUrl.length === 0) {
    throw new Error('[RpcUrl] The backend returned no Solana RPC URL.');
  }

  cachedRpcUrl = envelope.rpcUrl;
  cachedAt = Date.now();

  return envelope.rpcUrl;
}

export const rpcUrlProvider = {
  /** Synchronous best-effort URL for optimistic callers (may be empty before first resolve). */
  getCachedOrFallback(): string {
    return cachedRpcUrl ?? Env.solanaRpcUrl;
  },

  /** Resolves the RPC URL, using the cache when it is still fresh. */
  async get(): Promise<string> {
    if (cachedRpcUrl !== null && Date.now() - cachedAt < RPC_URL_TTL_MS) {
      return cachedRpcUrl;
    }

    if (inFlight !== null) {
      return inFlight;
    }

    inFlight = resolveFromBackend()
      .catch((cause: unknown) => {
        console.warn('[RpcUrl] Backend RPC URL unavailable, using env fallback:', cause);

        if (Env.solanaRpcUrl.length === 0) {
          throw new Error('[RpcUrl] No Solana RPC URL is available (backend and env both unset).');
        }

        return Env.solanaRpcUrl;
      })
      .finally(() => {
        inFlight = null;
      });

    return inFlight;
  },
};
