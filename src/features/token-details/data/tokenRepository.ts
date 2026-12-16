import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';
import type { CandleData, TimeframeOption, TokenDetails } from '../domain/tokenTypes';

function formatCompactUsd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '-';
  }

  if (value >= 1_000_000_000) {
    return `$${(value / 1_000_000_000).toFixed(2)}B`;
  }

  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`;
  }

  if (value >= 1_000) {
    return `$${(value / 1_000).toFixed(1)}K`;
  }

  return `$${value.toFixed(0)}`;
}

const FALLBACK_TOKEN_ICON = require('@/assets/home-screen/token/random-token.png');

const SYMBOL_TO_MINT = new Map<string, string>([
  ['sol', 'So11111111111111111111111111111111111111112'],
  ['usdc', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'],
  ['usdt', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'],
]);

const CACHE_TTL_MS = 60_000;

interface TokenDetailsApiDto {
  mint: string;
  name: string;
  symbol: string;
  icon: string;
  priceUsd: number;
  changePercent: number;
  changeAmountUsd: number;
  marketCapUsd: number;
  liquidityUsd: number;
  volumeUsd?: number;
  volume24hUsd: number;
  holders: number | null;
  top10HoldersPct: number | null;
  riskLevel: 'Low' | 'Medium' | 'High';
  isVerified: boolean;
  mintAuthorityRevoked: boolean;
  freezeAuthorityRevoked: boolean;
  description: string;
  quickAiReview: string;
  socials: {
    website?: string;
    telegram?: string;
    discord?: string;
    x?: string;
  };
  timeframe: TimeframeOption;
  candles: Array<{
    timestamp: number;
    open: number;
    high: number;
    low: number;
    close: number;
  }>;
  prices: number[];
}

interface TokenDetailsEnvelope {
  success?: boolean;
  data?: TokenDetailsApiDto;
}

type CacheEntry = {
  readonly details: TokenDetails;
  readonly expiresAtMs: number;
};

const detailCache = new Map<string, CacheEntry>();

function resolveMintAddress(rawId: string): string {
  const trimmed = rawId.trim();
  const mapped = SYMBOL_TO_MINT.get(trimmed.toLowerCase());

  return mapped ?? trimmed;
}

function formatHolderCount(count: number | null): string {
  if (count === null || !Number.isFinite(count) || count <= 0) {
    return '-';
  }

  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1)}M`;
  }

  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1)}K`;
  }

  return String(Math.round(count));
}

function mapDtoToTokenDetails(
  dto: TokenDetailsApiDto,
  previous?: TokenDetails,
): TokenDetails {
  const candles: CandleData[] = dto.candles.map((c) => ({
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
  }));

  const prices = dto.prices.length > 0 ? dto.prices : [dto.priceUsd, dto.priceUsd];

  const baseHistory: Record<TimeframeOption, number[]> = previous
    ? { ...previous.history, [dto.timeframe]: prices }
    : {
        '1H': prices,
        '6H': prices,
        '12H': prices,
        '24H': prices,
        '7D': prices,
        '30D': prices,
        ALL: prices,
      };

  const baseCandles: Record<TimeframeOption, CandleData[]> = previous?.candles
    ? { ...previous.candles, [dto.timeframe]: candles }
    : {
        '1H': candles,
        '6H': candles,
        '12H': candles,
        '24H': candles,
        '7D': candles,
        '30D': candles,
        ALL: candles,
      };

  return {
    id: dto.mint,
    name: dto.name,
    ticker: dto.symbol.startsWith('$') ? dto.symbol : `$${dto.symbol}`,
    icon: dto.icon.length > 0 ? { uri: dto.icon } : FALLBACK_TOKEN_ICON,
    iconUrl: dto.icon.length > 0 ? dto.icon : undefined,
    priceUsd: dto.priceUsd,
    changePercent: dto.changePercent,
    changeAmountUsd: dto.changeAmountUsd,
    history: baseHistory,
    candles: baseCandles,
    quickAiReview: `Quick AI review\n${dto.quickAiReview}`,
    stats: {
      mcap: dto.marketCapUsd > 0 ? formatCompactUsd(dto.marketCapUsd) : '-',
      dex: dto.isVerified ? 'Verified' : 'Unverified',
      top10: dto.top10HoldersPct !== null ? `${dto.top10HoldersPct.toFixed(1)}%` : '-',
      liq: dto.liquidityUsd > 0 ? formatCompactUsd(dto.liquidityUsd) : '-',
      snipper: dto.freezeAuthorityRevoked ? 'Safe' : 'Freeze',
      holders: formatHolderCount(dto.holders),
      dev: dto.mintAuthorityRevoked ? 'Revoked' : 'Active',
      risk: dto.riskLevel,
      volumeLabel: dto.timeframe,
      volume24h: (dto.volumeUsd ?? dto.volume24hUsd) > 0 ? formatCompactUsd(dto.volumeUsd ?? dto.volume24hUsd) : '-',
      volume24hChange: `${dto.changePercent >= 0 ? '+' : ''}${dto.changePercent.toFixed(2)}%`,
      volumeChangePositive: dto.changePercent >= 0,
    },
    description: dto.description,
    socials: dto.socials,
  };
}

export const tokenRepository = {
  resolveMint(id: string): string {
    return resolveMintAddress(id);
  },

  getCachedTokenDetails(id: string, timeframe: TimeframeOption): TokenDetails | undefined {
    const mint = resolveMintAddress(id);

    return detailCache.get(`${mint}:${timeframe}`)?.details;
  },

  createPlaceholder(id: string): TokenDetails {
    const mint = resolveMintAddress(id);
    const shortLabel = mint.length > 10 ? `${mint.slice(0, 4)}…${mint.slice(-4)}` : mint.toUpperCase();

    return {
      id: mint,
      name: shortLabel,
      ticker: `$${shortLabel}`,
      icon: FALLBACK_TOKEN_ICON,
      priceUsd: 0,
      changePercent: 0,
      changeAmountUsd: 0,
      history: {
        '1H': [0, 0],
        '6H': [0, 0],
        '12H': [0, 0],
        '24H': [0, 0],
        '7D': [0, 0],
        '30D': [0, 0],
        ALL: [0, 0],
      },
      quickAiReview: 'Quick AI review\nLoading live on-chain token analytics...',
      stats: {
        mcap: '-',
        dex: '-',
        top10: '-',
        liq: '-',
        snipper: '-',
        holders: '-',
        dev: '-',
        risk: '-',
        volumeLabel: '24H',
        volume24h: '-',
        volume24hChange: '-',
        volumeChangePositive: true,
      },
      description: 'Loading token details...',
      socials: {},
    };
  },

  async fetchTokenDetails(
    id: string,
    timeframe: TimeframeOption,
    options?: { forceRefresh?: boolean; previous?: TokenDetails },
  ): Promise<TokenDetails> {
    const mint = resolveMintAddress(id);
    const cacheKey = `${mint}:${timeframe}`;

    if (!options?.forceRefresh) {
      const cached = detailCache.get(cacheKey);

      if (cached !== undefined && Date.now() <= cached.expiresAtMs) {
        return cached.details;
      }
    }

    const envelope = await apiClient.request<TokenDetailsEnvelope, undefined>({
      method: 'GET',
      path: `${Endpoints.market.tokenDetails}/${encodeURIComponent(mint)}`,
      query: { timeframe },
      auth: true,
      parse: parseJsonBody<TokenDetailsEnvelope>,
    });

    if (envelope.data === undefined) {
      throw new Error('Token details response did not include data.');
    }

    const mapped = mapDtoToTokenDetails(envelope.data, options?.previous);

    detailCache.set(cacheKey, {
      details: mapped,
      expiresAtMs: Date.now() + CACHE_TTL_MS,
    });

    return mapped;
  },
};
