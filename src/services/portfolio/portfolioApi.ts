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
  collectionName?: string;
  collectionCoingeckoId?: string;
  floorPriceUsd?: number;
  volume24hUsd?: number;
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

export interface FetchPortfolioOptions {
  /** Bypass the backend cache for a fresh read. */
  noCache?: boolean;
  /** Fetch a specific trading agent's portfolio instead of the user wallet. */
  agentId?: string;
}

/** Fetches a unified portfolio: the user's wallet, or a specific agent when `agentId` is set. */
export async function fetchPortfolio(options: FetchPortfolioOptions = {}): Promise<UnifiedPortfolio> {
  const query: Record<string, string | number | boolean> = {};

  if (options.noCache === true) {
    query.no_cache = 'true';
  }

  if (options.agentId !== undefined) {
    query.agent_id = options.agentId;
  }

  const envelope = await apiClient.request<PortfolioEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.portfolio.get,
    query: Object.keys(query).length > 0 ? query : undefined,
    auth: true,
    parse: parseJsonBody<PortfolioEnvelope>,
  });

  if (envelope.data === undefined) {
    throw new Error('The portfolio response did not include data.');
  }

  return envelope.data;
}
