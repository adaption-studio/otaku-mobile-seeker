import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';
import type {
  PerpMarketDetail,
  PerpOrderbook,
  PerpOrderbookLevel,
  PerpTimeframe,
} from '@/features/perps/domain/perpTypes';
import type { CandleData } from '@/features/token-details/domain/tokenTypes';

interface PhoenixMarketDto {
  symbol: string;
  marketStatus?: string;
  takerFee?: number;
  makerFee?: number;
  leverageTiers?: Array<{ maxLeverage?: number }>;
  metadata?: {
    name?: string;
    description?: string;
    assetClass?: string;
    logoUri?: string | null;
  };
}

interface MarketsEnvelope {
  success?: boolean;
  data?: {
    markets?: PhoenixMarketDto[];
  };
}

interface OrderbookEnvelope {
  success?: boolean;
  data?: {
    symbol?: string;
    bids?: Array<[number, number]>;
    asks?: Array<[number, number]>;
  };
}

interface FundingEnvelope {
  success?: boolean;
  data?: {
    points?: Array<{
      timestamp?: number;
      markPrice?: string | number;
      fundingRate?: string | number;
    }>;
  };
}

interface RawCandleRowDto {
  time?: number;
  timestamp?: number;
  open?: number | string;
  high?: number | string;
  low?: number | string;
  close?: number | string;
  markOpen?: number | string;
  markHigh?: number | string;
  markLow?: number | string;
  markClose?: number | string;
  o?: number | string;
  h?: number | string;
  l?: number | string;
  c?: number | string;
}

interface CandlesEnvelope {
  success?: boolean;
  data?: RawCandleRowDto[] | { bars?: RawCandleRowDto[]; candles?: RawCandleRowDto[] };
}

const MARKETS_CACHE_TTL_MS = 120_000;

const DETAIL_CACHE_TTL_MS = 30_000;

let cachedMarkets: { items: PhoenixMarketDto[]; expiresAtMs: number } | null = null;

const detailCache = new Map<
  string,
  { detail: PerpMarketDetail; orderbook: PerpOrderbook; expiresAtMs: number }
>();

export function getCachedPerpMarketDetail(
  rawSymbol: string,
  timeframe: PerpTimeframe,
): { detail: PerpMarketDetail; orderbook: PerpOrderbook } | undefined {
  const key = `${normalizePerpSymbol(rawSymbol)}:${timeframe}`;
  const entry = detailCache.get(key);

  if (entry === undefined || Date.now() > entry.expiresAtMs) {
    return undefined;
  }

  return { detail: entry.detail, orderbook: entry.orderbook };
}

export function normalizePerpSymbol(raw: string): string {
  return raw.trim().replace(/-PERP$/iu, '').toUpperCase();
}

interface CandleQueryParams {
  readonly timeframe: string;
  readonly limit: number;
}

function mapTimeframeToQuery(timeframe: PerpTimeframe): CandleQueryParams {
  switch (timeframe) {
    case 'LIVE':
      return { timeframe: '1m', limit: 30 };
    case '15M':
      return { timeframe: '1m', limit: 60 };
    case '1H':
      return { timeframe: '5m', limit: 48 };
    case '4H':
      return { timeframe: '15m', limit: 48 };
    case '1D':
      return { timeframe: '1h', limit: 24 };
    case '1W':
      return { timeframe: '4h', limit: 42 };
    case '1M':
      return { timeframe: '1d', limit: 30 };
  }
}

function mapLevels(raw: Array<[number, number]> | undefined, limit = 8): PerpOrderbookLevel[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const levels: PerpOrderbookLevel[] = [];
  let runningTotal = 0;

  for (const row of raw.slice(0, limit)) {
    const price = Number(row[0]);
    const size = Number(row[1]);

    if (!Number.isFinite(price) || !Number.isFinite(size) || price <= 0 || size <= 0) {
      continue;
    }

    runningTotal += size;
    levels.push({ price, size, total: runningTotal });
  }

  return levels;
}

async function fetchPhoenixMarketsList(): Promise<PhoenixMarketDto[]> {
  if (cachedMarkets !== null && Date.now() <= cachedMarkets.expiresAtMs) {
    return cachedMarkets.items;
  }

  const envelope = await apiClient.request<MarketsEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.perps.markets,
    auth: true,
    parse: parseJsonBody<MarketsEnvelope>,
  });

  const items = envelope.data?.markets ?? [];

  cachedMarkets = { items, expiresAtMs: Date.now() + MARKETS_CACHE_TTL_MS };

  return items;
}

export async function fetchPerpLogoMap(): Promise<Map<string, string>> {
  const markets = await fetchPhoenixMarketsList();
  const logos = new Map<string, string>();

  for (const m of markets) {
    const uri = m.metadata?.logoUri?.trim();

    if (uri && uri.length > 0) {
      logos.set(normalizePerpSymbol(m.symbol), uri);
    }
  }

  return logos;
}

export async function fetchPerpOrderbook(rawSymbol: string): Promise<PerpOrderbook> {
  const symbol = normalizePerpSymbol(rawSymbol);

  const envelope = await apiClient.request<OrderbookEnvelope, undefined>({
    method: 'GET',
    path: `${Endpoints.perps.markets}/${encodeURIComponent(symbol)}/orderbook`,
    auth: true,
    parse: parseJsonBody<OrderbookEnvelope>,
  });

  const bids = mapLevels(envelope.data?.bids, 8);
  const asks = mapLevels(envelope.data?.asks, 8);
  const bestBid = bids[0]?.price ?? 0;
  const bestAsk = asks[0]?.price ?? 0;
  const midPrice = bestBid > 0 && bestAsk > 0 ? (bestBid + bestAsk) / 2 : bestBid || bestAsk;
  const spreadUsd = bestBid > 0 && bestAsk > 0 ? Math.max(0, bestAsk - bestBid) : 0;
  const spreadPct = midPrice > 0 ? (spreadUsd / midPrice) * 100 : 0;

  return {
    symbol,
    bids,
    asks,
    midPrice,
    spreadUsd,
    spreadPct,
  };
}

export async function fetchPerpMarketDetail(
  rawSymbol: string,
  timeframe: PerpTimeframe,
): Promise<{ detail: PerpMarketDetail; orderbook: PerpOrderbook }> {
  const symbol = normalizePerpSymbol(rawSymbol);
  const cacheKey = `${symbol}:${timeframe}`;
  const cached = detailCache.get(cacheKey);

  if (cached !== undefined && Date.now() <= cached.expiresAtMs) {
    return { detail: cached.detail, orderbook: cached.orderbook };
  }

  const query = mapTimeframeToQuery(timeframe);

  const [markets, orderbook, fundingRes, candlesRes] = await Promise.all([
    fetchPhoenixMarketsList().catch(() => []),
    fetchPerpOrderbook(symbol).catch(
      (): PerpOrderbook => ({
        symbol,
        bids: [],
        asks: [],
        midPrice: 0,
        spreadUsd: 0,
        spreadPct: 0,
      }),
    ),
    apiClient
      .request<FundingEnvelope, undefined>({
        method: 'GET',
        path: `${Endpoints.perps.markets}/${encodeURIComponent(symbol)}/funding`,
        auth: true,
        parse: parseJsonBody<FundingEnvelope>,
      })
      .catch(() => ({ data: { points: [] } })),
    apiClient
      .request<CandlesEnvelope, undefined>({
        method: 'GET',
        path: `${Endpoints.perps.markets}/${encodeURIComponent(symbol)}/candles`,
        query: { timeframe: query.timeframe, limit: query.limit },
        auth: true,
        parse: parseJsonBody<CandlesEnvelope>,
      })
      .catch(() => ({ data: [] })),
  ]);

  const meta = markets.find((m) => m.symbol.toUpperCase() === symbol);
  const fundingPoints = fundingRes.data?.points ?? [];
  const latestFunding = fundingPoints[fundingPoints.length - 1];
  const latestFundingPrice = Number(latestFunding?.markPrice ?? 0);
  const latestFundingRate = Number(latestFunding?.fundingRate ?? 0);

  const rawCandleList = Array.isArray(candlesRes.data)
    ? candlesRes.data
    : (candlesRes.data?.bars ?? candlesRes.data?.candles ?? []);

  const sortedRawCandles = rawCandleList.slice().sort((left, right) => {
    const leftTs = Number(left.time ?? left.timestamp ?? 0);
    const rightTs = Number(right.time ?? right.timestamp ?? 0);

    return leftTs - rightTs;
  });

  const candles: CandleData[] = [];

  for (const row of sortedRawCandles) {
    const open = Number(row.open ?? row.markOpen ?? row.o);
    const high = Number(row.high ?? row.markHigh ?? row.h);
    const low = Number(row.low ?? row.markLow ?? row.l);
    const close = Number(row.close ?? row.markClose ?? row.c);

    if (
      Number.isFinite(open) &&
      Number.isFinite(high) &&
      Number.isFinite(low) &&
      Number.isFinite(close) &&
      close > 0
    ) {
      candles.push({ open, high, low, close });
    }
  }

  let prices: number[] = candles.map((c) => c.close);

  if (prices.length < 2 && fundingPoints.length >= 2) {
    prices = fundingPoints
      .slice(-30)
      .map((pt) => Number(pt.markPrice))
      .filter((n) => Number.isFinite(n) && n > 0);
  }

  const markPrice =
    orderbook.midPrice > 0
      ? orderbook.midPrice
      : (prices[prices.length - 1] ?? (latestFundingPrice > 0 ? latestFundingPrice : 0));

  if (prices.length < 2 && markPrice > 0) {
    prices = [markPrice, markPrice];
  }

  const startPrice = prices[0] ?? markPrice;
  const changeAmountUsd = markPrice - startPrice;
  const changePercent = startPrice > 0 ? (changeAmountUsd / startPrice) * 100 : 0;

  const detail: PerpMarketDetail = {
    symbol,
    name: meta?.metadata?.name ?? symbol,
    description:
      meta?.metadata?.description ??
      `${symbol}-PERP perpetual futures market powered by Phoenix Trade on Solana.`,
    assetClass: meta?.metadata?.assetClass ?? 'crypto',
    logoUri: meta?.metadata?.logoUri ?? undefined,
    markPrice,
    changePercent: Number.isFinite(changePercent) ? changePercent : 0,
    changeAmountUsd: Number.isFinite(changeAmountUsd) ? changeAmountUsd : 0,
    fundingRateHourlyPct: Number.isFinite(latestFundingRate) ? latestFundingRate / 100 : 0,
    maxLeverage: meta?.leverageTiers?.[0]?.maxLeverage ?? 20,
    takerFeePct: (meta?.takerFee ?? 0.00035) * 100,
    makerFeePct: (meta?.makerFee ?? 0.00005) * 100,
    candles,
    prices,
  };

  detailCache.set(cacheKey, {
    detail,
    orderbook,
    expiresAtMs: Date.now() + DETAIL_CACHE_TTL_MS,
  });

  return { detail, orderbook };
}

export interface PerpPositionDto {
  readonly id: string;
  readonly symbol: string;
  readonly side: 'long' | 'short';
  readonly sizeBase: number;
  readonly notionalUsd: number;
  readonly entryPrice: number;
  readonly markPrice: number;
  readonly unrealizedPnlUsd: number;
  readonly leverage?: number;
}

interface RawPhoenixPositionDto {
  symbol?: string;
  market?: string;
  side?: string;
  size?: number | string;
  baseSize?: number | string;
  notionalUsd?: number | string;
  entryPrice?: number | string;
  markPrice?: number | string;
  unrealizedPnl?: number | string;
  unrealizedPnlUsd?: number | string;
  leverage?: number | string;
}

interface TraderStateEnvelope {
  success?: boolean;
  data?: {
    positions?: RawPhoenixPositionDto[];
    traderState?: {
      positions?: RawPhoenixPositionDto[];
    };
  };
}

export async function fetchPerpPositions(): Promise<PerpPositionDto[]> {
  const envelope = await apiClient.request<TraderStateEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.perps.traderState,
    auth: true,
    parse: parseJsonBody<TraderStateEnvelope>,
  });

  const rawList =
    envelope.data?.positions ?? envelope.data?.traderState?.positions ?? [];

  const positions: PerpPositionDto[] = [];

  for (let idx = 0; idx < rawList.length; idx += 1) {
    const item = rawList[idx];
    const rawSize = Number(item.size ?? item.baseSize ?? 0);

    if (!Number.isFinite(rawSize) || rawSize === 0) {
      continue;
    }

    const symbol = normalizePerpSymbol(item.symbol ?? item.market ?? 'SOL');

    const side: 'long' | 'short' =
      item.side?.toLowerCase() === 'short' || rawSize < 0 ? 'short' : 'long';

    const sizeBase = Math.abs(rawSize);
    const entryPrice = Number(item.entryPrice ?? 0);
    const markPrice = Number(item.markPrice ?? entryPrice);
    const notionalRaw = Number(item.notionalUsd ?? sizeBase * markPrice);
    const pnlRaw = Number(item.unrealizedPnlUsd ?? item.unrealizedPnl ?? 0);
    const leverageRaw = item.leverage !== undefined ? Number(item.leverage) : undefined;

    positions.push({
      id: `${symbol}-${side}-${idx}`,
      symbol,
      side,
      sizeBase,
      notionalUsd: Number.isFinite(notionalRaw) ? Math.abs(notionalRaw) : 0,
      entryPrice: Number.isFinite(entryPrice) ? entryPrice : 0,
      markPrice: Number.isFinite(markPrice) ? markPrice : 0,
      unrealizedPnlUsd: Number.isFinite(pnlRaw) ? pnlRaw : 0,
      leverage:
        leverageRaw !== undefined && Number.isFinite(leverageRaw) && leverageRaw > 0
          ? leverageRaw
          : undefined,
    });
  }

  return positions;
}

interface BuiltPerpOrderEnvelope {
  success?: boolean;
  data?: {
    transaction?: string;
    serializedTransaction?: string;
  };
}

export async function prepareClosePerpPositionOrder(input: {
  readonly symbol: string;
  readonly side: 'buy' | 'sell';
  readonly size: string;
  readonly maxSlippageBps?: number;
}): Promise<{ readonly transactionBase64: string }> {
  const normalized = normalizePerpSymbol(input.symbol);
  const symbolParam = `${normalized}-PERP`;

  const envelope = await apiClient.request<
    BuiltPerpOrderEnvelope,
    {
      readonly symbol: string;
      readonly side: 'buy' | 'sell';
      readonly size: string;
      readonly reduceOnly: true;
      readonly maxSlippageBps?: number;
    }
  >({
    method: 'POST',
    path: Endpoints.perps.marketOrder,
    body: {
      symbol: symbolParam,
      side: input.side,
      size: input.size,
      reduceOnly: true,
      maxSlippageBps: input.maxSlippageBps,
    },
    auth: true,
    retry: false,
    parse: parseJsonBody<BuiltPerpOrderEnvelope>,
  });

  const txBase64 = envelope.data?.transaction ?? envelope.data?.serializedTransaction;

  if (!txBase64) {
    throw new Error('Phoenix Trade did not return a close transaction.');
  }

  return { transactionBase64: txBase64 };
}
