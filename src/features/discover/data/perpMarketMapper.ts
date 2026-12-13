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

export function extractBaseAsset(rawSymbol: string): string {
  const dashIndex = rawSymbol.indexOf('-');

  if (dashIndex <= 0) return rawSymbol.toUpperCase();

  return rawSymbol.slice(0, dashIndex).toUpperCase();
}

export function formatPerpSymbol(rawSymbol: string): string {
  const baseAsset = extractBaseAsset(rawSymbol);

  return `${baseAsset}-PERP`;
}

export function resolvePerpUnderlyingName(baseAsset: string): string {
  switch (baseAsset.toUpperCase()) {
    case 'SOL':
      return 'Solana';
    case 'BTC':
      return 'Bitcoin';
    case 'ETH':
      return 'Ethereum';
    case 'BONK':
      return 'Bonk';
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

function toFiniteNumber(value: number | undefined, fallback = 0): number {
  if (value === undefined || !Number.isFinite(value)) {
    return fallback;
  }

  return value;
}

export function mapBulkMarketToPerp(
  stat: BulkStatsMarketDto,
  ticker?: BulkTickerDto,
): DiscoverPerpMarket {
  const baseAsset = extractBaseAsset(stat.symbol);
  const markPriceUsd = toFiniteNumber(ticker?.markPrice ?? ticker?.lastPrice ?? stat.markPrice ?? stat.lastPrice);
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
    if (toFiniteNumber(item.markPrice ?? item.lastPrice) > 0 && toFiniteNumber(item.quoteVolume) > 0) {
      perps.push(mapBulkMarketToPerp(item, tickersBySymbol?.get(item.symbol)));
    }
  }

  return perps.sort((a, b) => b.volume24hUsd - a.volume24hUsd);
}
