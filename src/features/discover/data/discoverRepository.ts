import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { ignoreResponse, parseJsonBody } from '@/services/api/json';
import { normalizeTokenDisplayName } from '@/shared/tokens/displayName';
import type {
  DappCategory,
  DappSite,
  DiscoverTab,
  DiscoverToken,
  PredictCategory,
  PredictMarket,
} from '../domain/discoverTypes';

function loadAsset<T>(loader: () => T): T | undefined {
  try {
    return loader();
  } catch {
    return undefined;
  }
}

/** Neutral placeholder icon for tokens without a backend icon URL. */
const GENERIC_TOKEN_ICON = loadAsset(() => require('@/assets/home-screen/token/random-token.png'));

export const discoverRepository = {
  /** Fetches the Discover token list for a tab from the market API. */
  async fetchDiscoverTokens(tab: DiscoverTab = 'trending'): Promise<DiscoverToken[]> {
    const path =
      tab === 'top_gainers'
        ? Endpoints.market.gainers
        : tab === 'volume'
          ? Endpoints.market.volume
          : tab === 'new'
            ? Endpoints.market.newTokens
            : Endpoints.market.trending;

    const envelope = await apiClient.request<MarketTokensEnvelope, undefined>({
      method: 'GET',
      path,
      query: { limit: 50 },
      auth: true,
      parse: parseJsonBody<MarketTokensEnvelope>,
    });

    return (envelope.data ?? []).map(mapMarketTokenToDiscover);
  },

  async fetchExploreDapps(category: DappCategory = 'All'): Promise<DappSite[]> {
    const query = category === 'All' ? undefined : { category: category.toLowerCase() };

    const envelope = await apiClient.request<ExploreFeedEnvelope, undefined>({
      method: 'GET',
      path: Endpoints.dapps.explore,
      query,
      auth: false,
      parse: parseJsonBody<ExploreFeedEnvelope>,
    });

    if (!Array.isArray(envelope.sections) || envelope.sections.length === 0) {
      return [];
    }

    const seenIds = new Set<string>();
    const sites: DappSite[] = [];

    for (const section of envelope.sections) {
      if (!Array.isArray(section.dapps)) {
        continue;
      }

      for (const item of section.dapps) {
        if (seenIds.has(item.id)) {
          continue;
        }

        seenIds.add(item.id);
        sites.push(mapExploreDappToSite(item, sites.length + 1));
      }
    }

    return sites;
  },

  async fetchPredictionMarkets(category: PredictCategory = 'All'): Promise<PredictMarket[]> {
    const query = category === 'All' ? undefined : { category: category.toLowerCase() };

    const envelope = await apiClient.request<PantaMarketsEnvelope, undefined>({
      method: 'GET',
      path: Endpoints.prediction.markets,
      query,
      auth: true,
      parse: parseJsonBody<PantaMarketsEnvelope>,
    });

    const items = envelope.data?.items;

    if (!Array.isArray(items)) {
      return [];
    }

    const enriched = await enrichWithSpotPrices(items);

    return enriched.map(mapPantaMarketToPredict);
  },

  async recordDappVisit(dappId?: string, url?: string): Promise<void> {
    try {
      await apiClient.request<void, { dapp_id?: string; url?: string }>({
        method: 'POST',
        path: Endpoints.dapps.visit,
        body: { dapp_id: dappId, url },
        auth: false,
        retry: false,
        parse: ignoreResponse,
      });
    } catch (err: unknown) {
      console.warn('[discoverRepository] Failed to record dapp visit:', err instanceof Error ? err.message : String(err));
    }
  },
};

interface MarketTokenDto {
  mint: string;
  name: string;
  symbol: string;
  icon: string;
  price: number | string | null;
  volume: number | string | null;
  priceChange: number | string | null;
  marketCap: number | string | null;
}

interface MarketTokensEnvelope {
  success?: boolean;
  data?: MarketTokenDto[];
}

interface ExploreDappDto {
  id: string;
  name: string;
  description: string | null;
  url: string;
  icon: string | null;
  category: string;
  tags?: string[];
  isVerified?: boolean;
  rank?: number;
}

interface ExploreSectionDto {
  type: 'preferred' | 'country' | 'continental' | 'global';
  label: string;
  dapps: ExploreDappDto[];
}

interface ExploreFeedEnvelope {
  success?: boolean;
  country?: string;
  sections?: ExploreSectionDto[];
}

interface PantaMarketDto {
  marketId: string;
  category: string;
  title: string;
  description?: string;
  images?: string[];
  phase?: string;
  marketType?: string;
  startTime?: number | string;
  endTime?: number | string;
  resolutionTime?: number | string;
  region?: string;
  resolved?: boolean;
  status?: string;
  volumeUsdc?: string;
  campaignId?: string | null;
  createdByPartner?: boolean;
  yesPrice?: string | null;
  noPrice?: string | null;
  primaryYesPrice?: string | null;
  primaryNoPrice?: string | null;
  secondaryYesPrice?: string | null;
  secondaryNoPrice?: string | null;
}

interface PantaMarketsEnvelope {
  success?: boolean;
  data?: {
    items?: PantaMarketDto[];
    nextCursor?: string | null;
    disclaimer?: string;
  };
}

interface PantaMarketDetailEnvelope {
  success?: boolean;
  data?: PantaMarketDto;
}

/**
 * Per Panta's API, list rows carry catalog data only — odds (`yesPrice`/…)
 * are `null` on the list and filled on the per-market detail (spot prices).
 * Fetch the detail per distinct `marketId` (cached) and merge it in.
 */
const PANTA_DETAIL_TTL_MS = 60_000;

const PANTA_DETAIL_CONCURRENCY = 5;

const pantaDetailCache = new Map<string, { data: PantaMarketDto; expiresAt: number }>();

async function fetchPantaMarketDetail(marketId: string): Promise<PantaMarketDto | null> {
  const cached = pantaDetailCache.get(marketId);

  if (cached !== undefined && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  try {
    const envelope = await apiClient.request<PantaMarketDetailEnvelope, undefined>({
      method: 'GET',
      path: `${Endpoints.prediction.markets}/${encodeURIComponent(marketId)}`,
      auth: true,
      parse: parseJsonBody<PantaMarketDetailEnvelope>,
    });

    const data = envelope.data;

    if (data === undefined) {
      return null;
    }

    pantaDetailCache.set(marketId, { data, expiresAt: Date.now() + PANTA_DETAIL_TTL_MS });

    return data;
  } catch (cause: unknown) {
    console.warn('[discoverRepository] Failed to load market detail:', cause);

    return null;
  }
}

function mergePantaSpot(item: PantaMarketDto, detail: PantaMarketDto): PantaMarketDto {
  return {
    ...item,
    title: item.title.trim().length > 0 ? item.title : detail.title,
    yesPrice: item.yesPrice ?? detail.yesPrice,
    noPrice: item.noPrice ?? detail.noPrice,
    primaryYesPrice: item.primaryYesPrice ?? detail.primaryYesPrice,
    primaryNoPrice: item.primaryNoPrice ?? detail.primaryNoPrice,
    secondaryYesPrice: item.secondaryYesPrice ?? detail.secondaryYesPrice,
    secondaryNoPrice: item.secondaryNoPrice ?? detail.secondaryNoPrice,
  };
}

async function enrichWithSpotPrices(items: PantaMarketDto[]): Promise<PantaMarketDto[]> {
  const enriched: PantaMarketDto[] = [];

  for (let index = 0; index < items.length; index += PANTA_DETAIL_CONCURRENCY) {
    const batch = items.slice(index, index + PANTA_DETAIL_CONCURRENCY);

    const merged = await Promise.all(
      batch.map(async (item) => {
        const detail = await fetchPantaMarketDetail(item.marketId);

        return detail === null ? item : mergePantaSpot(item, detail);
      })
    );

    enriched.push(...merged);
  }

  return enriched;
}

function toNumber(value: number | string | null | undefined, fallback = 0): number {
  if (value === null || value === undefined) {
    return fallback;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeBackendDappCategory(cat?: string | null): Exclude<DappCategory, 'All'> {
  if (!cat) {
    return 'DeFi';
  }

  const lower = cat.toLowerCase();

  if (lower.includes('dex') || lower.includes('exchange') || lower.includes('trade')) {
    return 'Trading';
  }

  if (lower.includes('nft') || lower.includes('marketplace')) {
    return 'Marketplace';
  }

  if (lower.includes('tool') || lower.includes('infra') || lower.includes('bridge') || lower.includes('burn')) {
    return 'Tools';
  }

  return 'DeFi';
}

function normalizePantaCategory(cat?: string | null): Exclude<PredictCategory, 'All'> {
  if (!cat) {
    return 'Crypto';
  }

  const lower = cat.toLowerCase();

  if (lower.includes('politic')) {
    return 'Politics';
  }

  if (lower.includes('sport')) {
    return 'Sports';
  }

  if (lower.includes('cultur') || lower.includes('entert') || lower.includes('pop')) {
    return 'Culture';
  }

  return 'Crypto';
}

function formatPantaDate(timestamp?: number | string): string {
  if (!timestamp) {
    return 'Active';
  }

  const num = Number(timestamp);
  const date = Number.isFinite(num) && num > 0 ? new Date(num > 1e11 ? num : num * 1000) : new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return 'Active';
  }

  const month = date.toLocaleString('en-US', { month: 'short' });

  return `${date.getDate()} ${month} ${date.getFullYear()}`;
}

function mapMarketTokenToDiscover(item: MarketTokenDto): DiscoverToken {
  return {
    id: item.mint,
    name: normalizeTokenDisplayName(item.name),
    ticker: `$${item.symbol.toUpperCase()}`,
    icon: item.icon.length > 0 ? { uri: item.icon } : GENERIC_TOKEN_ICON,
    priceUsd: toNumber(item.price),
    priceChangePercent: toNumber(item.priceChange),
    timeframe: '24h',
    marketCap: toNumber(item.marketCap),
    volume24h: toNumber(item.volume),
  };
}

function mapExploreDappToSite(item: ExploreDappDto, fallbackRank: number): DappSite {
  return {
    id: item.id,
    name: item.name,
    category: normalizeBackendDappCategory(item.category),
    description: item.description ?? undefined,
    icon: item.icon ? { uri: item.icon } : undefined,
    iconLetter: item.name.length > 0 ? item.name[0] : 'D',
    url: item.url,
    rank: item.rank && item.rank > 0 ? item.rank : fallbackRank,
    isSolanaNative: true,
  };
}

function mapPantaMarketToPredict(item: PantaMarketDto): PredictMarket {
  const rawYesPrice = item.yesPrice ?? item.primaryYesPrice ?? '0.50';
  const parsedYes = Number(rawYesPrice);
  const yesProb = Number.isFinite(parsedYes) ? Math.max(1, Math.min(99, Math.round(parsedYes * 100))) : 50;
  const noProb = 100 - yesProb;

  return {
    id: item.marketId,
    title: item.title,
    category: normalizePantaCategory(item.category),
    expiryDate: formatPantaDate(item.resolutionTime || item.endTime),
    url: `https://panta.xyz/market/${item.marketId}`,
    volumeUsd: item.volumeUsdc ? `$${Math.round(Number(item.volumeUsdc)).toLocaleString()}` : undefined,
    outcomes: [
      { id: `${item.marketId}-yes`, name: 'Yes', probabilityPercent: yesProb, iconLetter: 'Y', iconBgColor: '#27C840' },
      { id: `${item.marketId}-no`, name: 'No', probabilityPercent: noProb, iconLetter: 'N', iconBgColor: '#FF4B4B' },
    ],
  };
}
