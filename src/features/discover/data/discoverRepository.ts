import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { ignoreResponse, parseJsonBody } from '@/services/api/json';
import { normalizeTokenDisplayName } from '@/shared/tokens/displayName';
import type {
  DappCategory,
  DappSite,
  DiscoverPerpMarket,
  DiscoverTab,
  DiscoverToken,
  PredictCategory,
  PredictFeedResult,
  PredictMarket,
} from '../domain/discoverTypes';
import {
  type BulkStatsMarketDto,
  type BulkStatsResponseDto,
  type BulkTickerDto,
  mapBulkStatsToPerps,
} from './perpMarketMapper';
import {
  type JupiterEventDto,
  mapPantaMarketToPredict as mapPantaDtoToPredict,
  type PantaMarketDto,
  parsePredictionMarketsEnvelope,
} from './predictEventMapper';

const BULK_API_BASE = 'https://mainnet-api1.bulk.trade/api/v1';

const PERP_ENRICH_LIMIT = 15;

function loadAsset<T>(loader: () => T): T | undefined {
  try {
    return loader();
  } catch {
    return undefined;
  }
}

/** Neutral placeholder icon for tokens without a backend icon URL. */
const GENERIC_TOKEN_ICON = loadAsset(() => require('@/assets/home-screen/token/random-token.png'));

function resolveMarketEndpoint(tab: DiscoverTab): string {
  switch (tab) {
    case 'top_gainers':
      return Endpoints.market.gainers;
    case 'volume':
      return Endpoints.market.volume;
    case 'stocks':
      return Endpoints.market.stocks;
    case 'market_cap':
      return Endpoints.market.marketCap;
    case 'new':
      return Endpoints.market.newTokens;
    case 'trending':
      return Endpoints.market.trending;
  }
}

export const discoverRepository = {
  /** Fetches the Discover token list for a tab from the market API. */
  async fetchDiscoverTokens(tab: DiscoverTab = 'trending'): Promise<DiscoverToken[]> {
    const path = resolveMarketEndpoint(tab);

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

    const envelope = await apiClient.request<PredictionMarketsEnvelope, undefined>({
      method: 'GET',
      path: Endpoints.prediction.markets,
      query,
      auth: true,
      parse: parseJsonBody<PredictionMarketsEnvelope>,
    });

    if (Array.isArray(envelope.data) || Array.isArray(envelope.data?.data)) {
      return parsePredictionMarketsEnvelope(envelope);
    }

    const items = envelope.data?.items;

    if (!Array.isArray(items)) {
      return [];
    }

    const enriched = await enrichWithSpotPrices(items);

    return enriched.map(mapPantaDtoToPredict);
  },

  async fetchPredictionFeed(category: PredictCategory = 'All'): Promise<PredictFeedResult> {
    const buildFeedQuery = (filter: 'live' | 'trending'): Record<string, string> =>
      category === 'All'
        ? { filter, includeMarkets: 'true' }
        : { category: category.toLowerCase(), filter, includeMarkets: 'true' };

    const [liveEnvelope, trendingEnvelope] = await Promise.all([
      apiClient.request<PredictionMarketsEnvelope, undefined>({
        method: 'GET',
        path: Endpoints.prediction.markets,
        query: buildFeedQuery('live'),
        auth: true,
        parse: parseJsonBody<PredictionMarketsEnvelope>,
      }),
      apiClient.request<PredictionMarketsEnvelope, undefined>({
        method: 'GET',
        path: Endpoints.prediction.markets,
        query: buildFeedQuery('trending'),
        auth: true,
        parse: parseJsonBody<PredictionMarketsEnvelope>,
      }),
    ]);

    const parseSection = async (
      envelope: PredictionMarketsEnvelope,
      markAsLive: boolean,
    ): Promise<PredictMarket[]> => {
      if (Array.isArray(envelope.data) || Array.isArray(envelope.data?.data)) {
        const mapped = parsePredictionMarketsEnvelope(envelope);

        return markAsLive ? mapped.map((item) => ({ ...item, isLive: true })) : mapped;
      }

      const legacyItems = envelope.data?.items;

      if (Array.isArray(legacyItems)) {
        const enriched = await enrichWithSpotPrices(legacyItems);
        const mapped = enriched.map(mapPantaDtoToPredict);

        return markAsLive ? mapped.map((item) => ({ ...item, isLive: true })) : mapped;
      }

      return [];
    };

    const [liveItems, trendingItems] = await Promise.all([
      parseSection(liveEnvelope, true),
      parseSection(trendingEnvelope, false),
    ]);

    const resolvedLive =
      liveItems.length > 0 ? liveItems : trendingItems.filter((item) => Boolean(item.isLive));

    return {
      live: resolvedLive,
      trending: trendingItems,
    };
  },

  async fetchPerpMarkets(): Promise<DiscoverPerpMarket[]> {
    const statsRes = await fetch(`${BULK_API_BASE}/stats?period=1d`, {
      headers: { Accept: 'application/json' },
    });

    if (!statsRes.ok) {
      throw new Error(`Failed to load perp markets (${statsRes.status})`);
    }

    const statsBody = parseJsonBody<BulkStatsResponseDto>(await statsRes.text());
    const rawMarkets = Array.isArray(statsBody.markets) ? statsBody.markets : [];

    const activeTop = rawMarkets
      .filter((item: BulkStatsMarketDto) => (item.markPrice ?? 0) > 0 && (item.quoteVolume ?? 0) > 0)
      .sort((a, b) => (b.quoteVolume ?? 0) - (a.quoteVolume ?? 0))
      .slice(0, PERP_ENRICH_LIMIT);

    const tickerResults = await Promise.allSettled(
      activeTop.map(async (item) => {
        const res = await fetch(`${BULK_API_BASE}/ticker/${encodeURIComponent(item.symbol)}`, {
          headers: { Accept: 'application/json' },
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        return parseJsonBody<BulkTickerDto>(await res.text());
      }),
    );

    const tickersBySymbol = new Map<string, BulkTickerDto>();

    tickerResults.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        tickersBySymbol.set(result.value.symbol, result.value);
      } else {
        const failedSymbol = activeTop[index]?.symbol ?? 'unknown';
        console.warn(`[discoverRepository] Perp ticker failed for ${failedSymbol}:`, result.reason);
      }
    });

    return mapBulkStatsToPerps(activeTop, tickersBySymbol);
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

interface PredictionMarketsEnvelope {
  success?: boolean;
  data?:
    | {
        items?: PantaMarketDto[];
        data?: JupiterEventDto[];
        nextCursor?: string | null;
        disclaimer?: string;
      }
    | JupiterEventDto[];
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
