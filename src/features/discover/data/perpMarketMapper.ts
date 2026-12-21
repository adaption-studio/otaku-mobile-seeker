import type { DiscoverPerpMarket } from '../domain/discoverTypes';

export interface BulkStatsMarketDto {
  symbol: string;
  volume?: number;
  quoteVolume?: number;
  openInterest?: number;
  fundingRate?: number;
  fundingRateAnnualized?: number;
  lastPrice?: number;
  markPrice?: number;
}

export interface BulkStatsResponseDto {
  markets?: BulkStatsMarketDto[];
}

export interface BulkTickerDto {
  symbol: string;
  priceChange?: number;
  priceChangePercent?: number;
  lastPrice?: number;
  quoteVolume?: number;
  markPrice?: number;
  openInterest?: number;
  fundingRate?: number;
}

export interface PhoenixCatalogMarketDto {
  readonly symbol?: string;
  readonly marketStatus?: string | null;
  readonly baseLotsDecimals?: number | null;
  readonly metadata?: {
    readonly name?: string | null;
    readonly assetClass?: string | null;
    readonly logoUri?: string | null;
    readonly classifications?: readonly string[] | null;
  } | null;
  readonly statsSnapshot?: {
    readonly openInterestBaseLots?: string | number | null;
  } | null;
}

export interface PhoenixFundingPointDto {
  readonly timestamp?: number | string;
  readonly markPrice?: number | string;
  readonly fundingRate?: number | string;
}

export interface PhoenixFundingSeriesDto {
  readonly symbol?: string;
  readonly points?: readonly PhoenixFundingPointDto[];
}

export interface PhoenixMarketsOverviewEnvelope {
  readonly success?: boolean;
  readonly data?: {
    readonly markets?:
      | readonly PhoenixCatalogMarketDto[]
      | { readonly markets?: readonly PhoenixCatalogMarketDto[] };
    readonly stats?:
      | readonly PhoenixFundingSeriesDto[]
      | { readonly series?: readonly PhoenixFundingSeriesDto[] };
  };
}

const PERP_NOISE_WORDS = new Set([
  'token',
  'tokens',
  'coin',
  'coins',
  'perp',
  'perps',
  'perpetual',
  'perpetuals',
  'future',
  'futures',
  'contract',
  'market',
  'markets',
  'usdc',
]);

const QUERY_SYNONYMS = new Map<string, string>([
  ['stock', 'equities'],
  ['stocks', 'equities'],
  ['equity', 'equities'],
  ['forex', 'fx'],
  ['currency', 'fx'],
  ['currencies', 'fx'],
  ['gold', 'xau'],
  ['silver', 'xag'],
]);

export function extractBaseAsset(rawSymbol: string): string {
  const dashIndex = rawSymbol.indexOf('-');

  if (dashIndex <= 0) {
    return rawSymbol.toUpperCase();
  }

  return rawSymbol.slice(0, dashIndex).toUpperCase();
}

export function formatPerpSymbol(rawSymbol: string): string {
  const baseAsset = extractBaseAsset(rawSymbol);

  return `${baseAsset}-PERP`;
}

export function resolvePerpUnderlyingName(baseAsset: string): string {
  switch (baseAsset.toUpperCase().replace(/^K(?=[A-Z]{3,})/u, '')) {
    case 'SOL':
      return 'Solana';
    case 'BTC':
      return 'Bitcoin';
    case 'ETH':
      return 'Ethereum';
    case 'BONK':
      return 'Bonk';
    case 'PEPE':
      return 'Pepe';
    case 'SHIB':
      return 'Shiba Inu';
    case 'PUMP':
      return 'Pump.fun';
    case 'JUP':
      return 'Jupiter';
    case 'WIF':
      return 'dogwifhat';
    case 'HYPE':
      return 'Hyperliquid';
    case 'JTO':
      return 'Jito';
    case 'SUI':
      return 'Sui';
    case 'DOGE':
      return 'Dogecoin';
    case 'ZEC':
      return 'Zcash';
    case 'MON':
      return 'Monad';
    case 'BNB':
      return 'BNB';
    case 'AAVE':
      return 'Aave';
    case 'TAO':
      return 'Bittensor';
    case 'ENA':
      return 'Ethena';
    case 'US500':
      return 'S&P 500';
    case 'QQQ':
      return 'Nasdaq 100';
    case 'NVDA':
      return 'NVIDIA';
    case 'AAPL':
      return 'Apple';
    case 'META':
      return 'Meta';
    case 'TSLA':
      return 'Tesla';
    default:
      return baseAsset;
  }
}

export function formatFundingRatePercent(fundingPercent: number): string {
  if (!Number.isFinite(fundingPercent) || Math.abs(fundingPercent) < 0.0005) {
    return '0.000%';
  }

  const sign = fundingPercent > 0 ? '+' : '-';

  return `${sign}${Math.abs(fundingPercent).toFixed(3)}%`;
}

export function formatOpenInterestUsd(openInterestUsd: number): string {
  if (!Number.isFinite(openInterestUsd) || openInterestUsd <= 0) {
    return '$0';
  }

  if (openInterestUsd >= 1_000_000_000) {
    return `$${(openInterestUsd / 1_000_000_000).toFixed(1)}B`;
  }

  if (openInterestUsd >= 100_000_000) {
    return `$${Math.round(openInterestUsd / 1_000_000)}M`;
  }

  if (openInterestUsd >= 1_000_000) {
    return `$${(openInterestUsd / 1_000_000).toFixed(1)}M`;
  }

  if (openInterestUsd >= 1_000) {
    return `$${Math.round(openInterestUsd / 1_000)}K`;
  }

  return `$${Math.round(openInterestUsd)}`;
}

function toFiniteNumber(value: number | string | null | undefined, fallback = 0): number {
  if (value === undefined || value === null) {
    return fallback;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
}

function safeHttpsLogo(raw: string | null | undefined): string | undefined {
  const trimmed = raw?.trim();

  if (!trimmed || !trimmed.startsWith('https://')) {
    return undefined;
  }

  return trimmed;
}

export function mapBulkMarketToPerp(
  stat: BulkStatsMarketDto,
  ticker?: BulkTickerDto,
): DiscoverPerpMarket {
  const baseAsset = extractBaseAsset(stat.symbol);

  const markPriceUsd = toFiniteNumber(
    ticker?.markPrice ?? ticker?.lastPrice ?? stat.markPrice ?? stat.lastPrice,
  );

  const openInterestBase = toFiniteNumber(ticker?.openInterest ?? stat.openInterest);
  const rawFunding = toFiniteNumber(ticker?.fundingRate ?? stat.fundingRate);
  const volume24hUsd = toFiniteNumber(ticker?.quoteVolume ?? stat.quoteVolume);
  const priceChangePercent = toFiniteNumber(ticker?.priceChangePercent);

  return {
    id: stat.symbol,
    symbol: formatPerpSymbol(stat.symbol),
    baseAsset,
    underlyingName: resolvePerpUnderlyingName(baseAsset),
    markPriceUsd,
    priceChangePercent,
    fundingRatePercent: rawFunding * 100,
    openInterestUsd: Math.max(0, openInterestBase * markPriceUsd),
    volume24hUsd: Math.max(0, volume24hUsd),
  };
}

export function mapBulkStatsToPerps(
  markets: BulkStatsMarketDto[],
  tickersBySymbol?: Map<string, BulkTickerDto>,
): DiscoverPerpMarket[] {
  const perps: DiscoverPerpMarket[] = [];

  for (const item of markets) {
    if (
      toFiniteNumber(item.markPrice ?? item.lastPrice) > 0 &&
      toFiniteNumber(item.quoteVolume) > 0
    ) {
      perps.push(mapBulkMarketToPerp(item, tickersBySymbol?.get(item.symbol)));
    }
  }

  return perps.sort((a, b) => b.volume24hUsd - a.volume24hUsd);
}

interface SeriesMetrics {
  readonly markPriceUsd: number;
  readonly priceChangePercent: number;
  readonly fundingRatePercent: number;
}

function buildFundingMetricsMap(
  rawStats: PhoenixMarketsOverviewEnvelope['data'] extends infer D
    ? D extends { readonly stats?: infer S }
      ? S
      : undefined
    : undefined,
): Map<string, SeriesMetrics> {
  const map = new Map<string, SeriesMetrics>();

  if (!rawStats) {
    return map;
  }

  const seriesList = Array.isArray(rawStats)
    ? rawStats
    : 'series' in rawStats && Array.isArray(rawStats.series)
      ? rawStats.series
      : [];

  for (const entry of seriesList) {
    const sym = entry.symbol?.trim().toUpperCase();
    const points = entry.points;

    if (!sym || !points || points.length === 0) {
      continue;
    }

    const latest = points[points.length - 1];
    const markPriceUsd = toFiniteNumber(latest?.markPrice, 0);

    if (markPriceUsd <= 0) {
      continue;
    }

    const latestTsSec = toFiniteNumber(latest?.timestamp, 0);
    const target24hTsSec = latestTsSec > 86_400 ? latestTsSec - 86_400 : 0;
    let anchor24h = points[Math.max(0, points.length - 25)];

    if (target24hTsSec > 0) {
      for (let idx = points.length - 1; idx >= 0; idx -= 1) {
        const pt = points[idx];
        const ts = toFiniteNumber(pt?.timestamp, 0);

        if (ts > 0 && ts <= target24hTsSec) {
          anchor24h = pt;
          break;
        }
      }
    }

    const refPrice = toFiniteNumber(anchor24h?.markPrice, markPriceUsd);

    const priceChangePercent =
      refPrice > 0 ? ((markPriceUsd - refPrice) / refPrice) * 100 : 0;

    // Phoenix funding overview reports hourly funding in bps (divide by 100 for %).
    const rawFundingBps = toFiniteNumber(latest?.fundingRate, 0);
    const fundingRatePercent = rawFundingBps / 100;

    map.set(sym, {
      markPriceUsd,
      priceChangePercent,
      fundingRatePercent,
    });
  }

  return map;
}

export function mapPhoenixCatalogToDiscoverPerps(
  envelope: PhoenixMarketsOverviewEnvelope,
  fallbackByBaseAsset?: ReadonlyMap<string, DiscoverPerpMarket>,
): DiscoverPerpMarket[] {
  const rawMarketsField = envelope.data?.markets;

  const catalog = Array.isArray(rawMarketsField)
    ? rawMarketsField
    : rawMarketsField && 'markets' in rawMarketsField && Array.isArray(rawMarketsField.markets)
      ? rawMarketsField.markets
      : [];

  if (catalog.length === 0) {
    return [];
  }

  const fundingMetrics = buildFundingMetricsMap(envelope.data?.stats);
  const results: DiscoverPerpMarket[] = [];

  for (const row of catalog) {
    const rawSym = row.symbol?.trim();

    if (!rawSym) {
      continue;
    }

    const status = (row.marketStatus ?? 'active').trim().toLowerCase();

    if (status !== 'active') {
      continue;
    }

    const baseAsset = extractBaseAsset(rawSym);
    const metrics = fundingMetrics.get(baseAsset);
    const fallback = fallbackByBaseAsset?.get(baseAsset);
    const markPriceUsd = metrics?.markPriceUsd ?? fallback?.markPriceUsd ?? 0;
    const priceChangePercent = metrics?.priceChangePercent ?? fallback?.priceChangePercent ?? 0;
    const fundingRatePercent = metrics?.fundingRatePercent ?? fallback?.fundingRatePercent ?? 0;

    const oiLots = toFiniteNumber(row.statsSnapshot?.openInterestBaseLots, 0);
    const decimals = row.baseLotsDecimals ?? 0;

    const computedOiUsd =
      oiLots > 0 && markPriceUsd > 0 && Number.isFinite(decimals)
        ? (oiLots / 10 ** decimals) * markPriceUsd
        : 0;

    const openInterestUsd = computedOiUsd > 0 ? computedOiUsd : (fallback?.openInterestUsd ?? 0);
    const tags: readonly string[] = row.metadata?.classifications ?? [];

    const rawAssetClass = row.metadata?.assetClass?.trim().toLowerCase();

    const assetClass =
      rawAssetClass && rawAssetClass.length > 0
        ? rawAssetClass
        : tags.some((t: string) => t.toLowerCase() === 'fx')
          ? 'fx'
          : 'crypto';

    const underlyingName =
      row.metadata?.name?.trim() || resolvePerpUnderlyingName(baseAsset);

    results.push({
      id: rawSym,
      symbol: `${rawSym}-PERP`,
      baseAsset,
      underlyingName,
      iconUrl: safeHttpsLogo(row.metadata?.logoUri) ?? fallback?.iconUrl,
      assetClass,
      tags,
      markPriceUsd,
      priceChangePercent,
      fundingRatePercent,
      openInterestUsd,
      volume24hUsd: fallback?.volume24hUsd ?? openInterestUsd,
    });
  }

  return results.sort((left, right) => {
    if (right.openInterestUsd !== left.openInterestUsd) {
      return right.openInterestUsd - left.openInterestUsd;
    }

    const leftFeatured = left.tags?.includes('featured') ? 1 : 0;
    const rightFeatured = right.tags?.includes('featured') ? 1 : 0;

    if (rightFeatured !== leftFeatured) {
      return rightFeatured - leftFeatured;
    }

    return left.symbol.localeCompare(right.symbol);
  });
}

export function tokenizePerpSearchQuery(rawQuery: string): string[] {
  const cleaned = rawQuery
    .trim()
    .toLowerCase()
    .replace(/^\$+/u, '')
    .replace(/[-_/]/gu, ' ');

  if (cleaned.length === 0) {
    return [];
  }

  const rawParts = cleaned.split(/\s+/u);
  const meaningful: string[] = [];

  for (const part of rawParts) {
    const trimmed = part.replace(/^\$+/u, '').trim();

    if (trimmed.length === 0) {
      continue;
    }

    if (!PERP_NOISE_WORDS.has(trimmed)) {
      meaningful.push(QUERY_SYNONYMS.get(trimmed) ?? trimmed);
    }
  }

  return meaningful;
}

export function filterAndRankPerpMarkets(
  markets: readonly DiscoverPerpMarket[],
  rawQuery: string,
): DiscoverPerpMarket[] {
  const tokens = tokenizePerpSearchQuery(rawQuery);

  if (tokens.length === 0) {
    return [...markets];
  }

  const scored: Array<{ readonly item: DiscoverPerpMarket; readonly score: number }> = [];

  for (const item of markets) {
    const baseLower = item.baseAsset.toLowerCase();
    const strippedKBase = baseLower.replace(/^k(?=[a-z]{3,})/u, '');
    const symbolLower = item.symbol.toLowerCase();
    const nameLower = item.underlyingName.toLowerCase();
    const classLower = (item.assetClass ?? '').toLowerCase();
    const tagsLower = (item.tags ?? []).map((t) => t.toLowerCase());

    let allMatched = true;
    let score = 0;

    for (const token of tokens) {
      if (baseLower === token || strippedKBase === token || symbolLower === token) {
        score += 120;
        continue;
      }

      if (baseLower.startsWith(token) || strippedKBase.startsWith(token)) {
        score += 90;
        continue;
      }

      if (nameLower === token) {
        score += 100;
        continue;
      }

      if (nameLower.startsWith(token)) {
        score += 75;
        continue;
      }

      if (classLower === token || tagsLower.includes(token)) {
        score += 55;
        continue;
      }

      if (
        baseLower.includes(token) ||
        nameLower.includes(token) ||
        symbolLower.includes(token) ||
        tagsLower.some((tag) => tag.includes(token))
      ) {
        score += 40;
        continue;
      }

      allMatched = false;
      break;
    }

    if (allMatched) {
      scored.push({ item, score });
    }
  }

  scored.sort((left, right) => {
    if (right.score !== left.score) {
      return right.score - left.score;
    }

    return right.item.openInterestUsd - left.item.openInterestUsd;
  });

  const ranked: DiscoverPerpMarket[] = [];

  for (const entry of scored) {
    ranked.push(entry.item);
  }

  return ranked;
}
