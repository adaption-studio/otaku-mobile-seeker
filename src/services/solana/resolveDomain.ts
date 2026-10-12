import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

interface ResolveDomainEnvelope {
  success?: boolean;
  address?: string;
  error?: string;
  code?: string;
}

/**
 * Resolves a Solana domain (e.g. `vitalik.sol`) to a public key via the backend
 * (`GET /api/v1/wallet/resolve-domain`). Returns null when the server cannot
 * resolve the domain (404 `DOMAIN_NOT_FOUND`).
 */
export async function resolveSolanaDomain(domain: string): Promise<string | null> {
  const envelope = await apiClient.request<ResolveDomainEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.wallet.resolveDomain,
    query: { domain },
    auth: true,
    parse: parseJsonBody<ResolveDomainEnvelope>,
  });

  return envelope.address ?? null;
}
