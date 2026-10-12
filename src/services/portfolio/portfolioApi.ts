import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

/** Unified wallet portfolio from `GET /api/v1/portfolio`. */
export interface PortfolioToken {
  name: string;
  symbol: string;
  icon: string;
  amount: string;
  value: string;
  change: number;
  numericValue: number;
  marketCap: number;
  mintAddress: string;
  balance: number;
  price: number;
}

export interface PortfolioCollectible {
  id: string;
  name: string;
  description: string;
  image: string;
  symbol: string;
}

export interface UnifiedPortfolio {
  items: PortfolioToken[];
  collectibles: PortfolioCollectible[];
  totalBalance: number;
  totalChange: { value: number; percentage: number };
}

interface PortfolioEnvelope {
  success?: boolean;
  data?: UnifiedPortfolio;
}

/** Fetches the authenticated wallet's unified portfolio (optionally bypassing cache). */
export async function fetchPortfolio(noCache = false): Promise<UnifiedPortfolio> {
  const envelope = await apiClient.request<PortfolioEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.portfolio.get,
    query: noCache ? { no_cache: 'true' } : undefined,
    auth: true,
    parse: parseJsonBody<PortfolioEnvelope>,
  });

  if (envelope.data === undefined) {
    throw new Error('The portfolio response did not include data.');
  }

  return envelope.data;
}
