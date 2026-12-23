import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { ignoreResponse, parseJsonBody } from '@/services/api/json';
import { fetchPerpLogoMap, normalizePerpSymbol } from '@/services/perps/perpsApi';
import { tokenBookmarksService } from '@/services/token/tokenBookmarksService';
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
  mapPhoenixCatalogToDiscoverPerps,
  type PhoenixMarketsOverviewEnvelope,
} from './perpMarketMapper';
import {
  type JupiterEventDto,
  mapPantaMarketToPredict as mapPantaDtoToPredict,
  type PantaMarketDto,
  parsePredictionMarketsEnvelope,
} from './predictEventMapper';

const BULK_API_BASE = 'https://mainnet-api1.bulk.trade/api/v1';

const PERP_ENRICH_LIMIT = 15;

const TOKEN_CACHE_TTL_MS = 60_000;

const TOKEN_SEARCH_CACHE_TTL_MS = 30_000;

const PERP_CACHE_TTL_MS = 30_000;

const DAPP_CACHE_TTL_MS = 300_000;

const PREDICT_CACHE_TTL_MS = 45_000;

const SOLANA_MINT_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/u;

type CacheEntry<T> = {
  readonly data: T;
  readonly expiresAtMs: number;
};

let perpMarketsCache: CacheEntry<DiscoverPerpMarket[]> | null = null;

const tokenTabCache = new Map<DiscoverTab, CacheEntry<DiscoverToken[]>>();

const tokenSearchCache = new Map<string, CacheEntry<DiscoverToken[]>>();

const dappCategoryCache = new Map<DappCategory, CacheEntry<DappSite[]>>();

const predictFeedCache = new Map<PredictCategory, CacheEntry<PredictFeedResult>>();

function readFreshCache<K, T>(cache: Map<K, CacheEntry<T>>, key: K): T | undefined {
  const entry = cache.get(key);

  if (entry === undefined) {
    return undefined;
  }

  if (Date.now() > entry.expiresAtMs) {
    return undefined;
  }

  return entry.data;
}

function readAnyCache<K, T>(cache: Map<K, CacheEntry<T>>, key: K): T | undefined {
  return cache.get(key)?.data;
}

function loadAsset<T>(loader: () => T): T | undefined {
  try {
    return loader();
  } catch {
    return undefined;
  }
}

/** Neutral placeholder icon for tokens without a backend icon URL. */
const GENERIC_TOKEN_ICON = loadAsset(() => require('@/assets/home-screen/token/random-token.png'));

function mapBookmarkedToDiscoverTokens(): DiscoverToken[] {
  return tokenBookmarksService.getBookmarks().map((item) => ({
    id: item.id,
    name: normalizeTokenDisplayName(item.name),
    ticker: item.ticker,
    icon: item.iconUri ? { uri: item.iconUri } : GENERIC_TOKEN_ICON,
    priceUsd: item.priceUsd,
    priceChangePercent: item.priceChangePercent,
    timeframe: '24H',
    marketCap: item.marketCap,
  }));
}

function resolveMarketEndpoint(tab: Exclude<DiscoverTab, 'bookmarked'>): string {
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
  getCachedDiscoverTokens(tab: DiscoverTab = 'trending'): DiscoverToken[] | undefined {
    if (tab === 'bookmarked') {
      return mapBookmarkedToDiscoverTokens();
    }

    return readAnyCache(tokenTabCache, tab);
  },

  getCachedExploreDapps(category: DappCategory = 'All'): DappSite[] | undefined {
    return readAnyCache(dappCategoryCache, category);
  },

  getCachedPerpMarkets(): DiscoverPerpMarket[] | undefined {
    return perpMarketsCache?.data;
  },

  getCachedPredictionFeed(category: PredictCategory = 'All'): PredictFeedResult | undefined {
    return readAnyCache(predictFeedCache, category);
  },

  /** Fetches the Discover token list for a tab from the market API (with 60s client cache). */
  async fetchDiscoverTokens(
    tab: DiscoverTab = 'trending',
    options?: { forceRefresh?: boolean },
  ): Promise<DiscoverToken[]> {
    if (tab === 'bookmarked') {
      return mapBookmarkedToDiscoverTokens();
    }

    if (!options?.forceRefresh) {
      const fresh = readFreshCache(tokenTabCache, tab);

      if (fresh !== undefined) {
        return fresh;
      }
    }

    const path = resolveMarketEndpoint(tab);

    const envelope = await apiClient.request<MarketTokensEnvelope, undefined>({
      method: 'GET',
      path,
      query: { limit: 50 },
      auth: true,
      parse: parseJsonBody<MarketTokensEnvelope>,
    });

    const mapped = (envelope.data ?? []).map(mapMarketTokenToDiscover);

    tokenTabCache.set(tab, { data: mapped, expiresAtMs: Date.now() + TOKEN_CACHE_TTL_MS });

    tokenBookmarksService.updateBookmarkPrices(
      mapped.map((token) => ({
        id: token.id,
        priceUsd: token.priceUsd,
        priceChangePercent: token.priceChangePercent,
        marketCap: token.marketCap,
      })),
    );

    return mapped;
  },

  /** Searches Solana tokens by name, ticker ($SYMBOL), or mint/contract address (30s cache). */
  async searchDiscoverTokens(rawQuery: string, limit = 30): Promise<DiscoverToken[]> {
    const trimmed = rawQuery.trim();

    if (trimmed.length === 0) {
      return [];
    }

    const isExactMint = SOLANA_MINT_PATTERN.test(trimmed);
    const cacheKey = isExactMint ? trimmed : trimmed.toLowerCase();
    const fresh = readFreshCache(tokenSearchCache, cacheKey);

    if (fresh !== undefined) {
      return fresh;
    }

    const envelope = await apiClient.request<MarketTokensEnvelope, undefined>({
      method: 'GET',
      path: Endpoints.market.search,
      query: { q: trimmed, limit },
      auth: true,
      parse: parseJsonBody<MarketTokensEnvelope>,
    });

    const mapped = (envelope.data ?? []).map(mapMarketTokenToDiscover);

    tokenSearchCache.set(cacheKey, {
      data: mapped,
      expiresAtMs: Date.now() + TOKEN_SEARCH_CACHE_TTL_MS,
    });

    return mapped;
  },

  async fetchExploreDapps(
    category: DappCategory = 'All',
    options?: { forceRefresh?: boolean },
  ): Promise<DappSite[]> {
    if (!options?.forceRefresh) {
      const fresh = readFreshCache(dappCategoryCache, category);

      if (fresh !== undefined) {
        return fresh;
      }
    }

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

    dappCategoryCache.set(category, { data: sites, expiresAtMs: Date.now() + DAPP_CACHE_TTL_MS });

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

  async fetchPredictionFeed(
    category: PredictCategory = 'All',
    options?: { forceRefresh?: boolean },
  ): Promise<PredictFeedResult> {
    if (!options?.forceRefresh) {
      const fresh = readFreshCache(predictFeedCache, category);

      if (fresh !== undefined) {
        return fresh;
      }
    }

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

    const result: PredictFeedResult = {
      live: resolvedLive,
      trending: trendingItems,
    };

    predictFeedCache.set(category, {
      data: result,
      expiresAtMs: Date.now() + PREDICT_CACHE_TTL_MS,
    });

    return result;
  },

  async fetchPerpMarkets(options?: { forceRefresh?: boolean }): Promise<DiscoverPerpMarket[]> {
    if (
      !options?.forceRefresh &&
      perpMarketsCache !== null &&
      Date.now() <= perpMarketsCache.expiresAtMs
    ) {
      return perpMarketsCache.data;
    }

    const fetchLegacyBulkFallback = async (): Promise<DiscoverPerpMarket[]> => {
      const statsRes = await fetch(`${BULK_API_BASE}/stats?period=1d`, {
        headers: { Accept: 'application/json' },
      });

      if (!statsRes.ok) {
        return [];
      }

      const statsBody = parseJsonBody<BulkStatsResponseDto>(await statsRes.text());
      const rawMarkets = Array.isArray(statsBody.markets) ? statsBody.markets : [];

      const activeTop = rawMarkets
        .filter(
          (item: BulkStatsMarketDto) =>
            (item.markPrice ?? 0) > 0 && (item.quoteVolume ?? 0) > 0,
        )
        .sort((a, b) => (b.quoteVolume ?? 0) - (a.quoteVolume ?? 0))
        .slice(0, PERP_ENRICH_LIMIT);

      const [tickerResults, phoenixLogos] = await Promise.all([
        Promise.allSettled(
          activeTop.map(async (item) => {
            const res = await fetch(
              `${BULK_API_BASE}/ticker/${encodeURIComponent(item.symbol)}`,
              { headers: { Accept: 'application/json' } },
            );

            if (!res.ok) {
              throw new Error(`HTTP ${res.status}`);
            }

            return parseJsonBody<BulkTickerDto>(await res.text());
          }),
        ),
        fetchPerpLogoMap().catch(() => new Map<string, string>()),
      ]);

      const tickersBySymbol = new Map<string, BulkTickerDto>();

      tickerResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          tickersBySymbol.set(result.value.symbol, result.value);
        } else {
          const failedSymbol = activeTop[index]?.symbol ?? 'unknown';
          console.warn(
            `[discoverRepository] Perp ticker failed for ${failedSymbol}:`,
            result.reason,
          );
        }
      });

      return mapBulkStatsToPerps(activeTop, tickersBySymbol).map((perp) => ({
        ...perp,
        iconUrl: phoenixLogos.get(normalizePerpSymbol(perp.symbol)),
      }));
    };

    try {
      const phoenixEnvelope = await apiClient.request<
        PhoenixMarketsOverviewEnvelope,
        undefined
      >({
        method: 'GET',
        path: Endpoints.perps.markets,
        auth: true,
        parse: parseJsonBody<PhoenixMarketsOverviewEnvelope>,
      });

      const phoenixMapped = mapPhoenixCatalogToDiscoverPerps(phoenixEnvelope);
      const hasPhoenixPrices = phoenixMapped.some((item) => item.markPriceUsd > 0);

      if (phoenixMapped.length > 0 && hasPhoenixPrices) {
        perpMarketsCache = {
          data: phoenixMapped,
          expiresAtMs: Date.now() + PERP_CACHE_TTL_MS,
        };

        return phoenixMapped;
      }

      if (phoenixMapped.length > 0) {
        const fallbackRows = await fetchLegacyBulkFallback().catch(() => []);
        const fallbackMap = new Map<string, DiscoverPerpMarket>();

        for (const row of fallbackRows) {
          fallbackMap.set(row.baseAsset.toUpperCase(), row);
        }

        const merged = mapPhoenixCatalogToDiscoverPerps(phoenixEnvelope, fallbackMap);

        perpMarketsCache = {
          data: merged,
          expiresAtMs: Date.now() + PERP_CACHE_TTL_MS,
        };

        return merged;
      }
    } catch (cause) {
      console.warn('[discoverRepository] Phoenix catalog fetch failed, trying fallback:', cause);
    }

    const legacy = await fetchLegacyBulkFallback();

    if (legacy.length > 0) {
      perpMarketsCache = {
        data: legacy,
        expiresAtMs: Date.now() + PERP_CACHE_TTL_MS,
      };
    }

    return legacy;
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
