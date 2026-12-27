import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';
import {
  normalizeEpochMs,
  parsePhoenixTraderStatePositions,
  type PerpPositionDto,
  type StreamPayload,
} from '@/services/perps/perpsRealtimeParsers';
import {
  PERP_ORDERBOOK_DEPTH,
  type PerpMarketDetail,
  type PerpOrderbook,
  type PerpOrderbookLevel,
  type PerpTimeframe,
} from '@/features/perps/domain/perpTypes';
import type { CandleData } from '@/features/token-details/domain/tokenTypes';

export type { PerpPositionDto };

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

export function mapTimeframeToQuery(timeframe: PerpTimeframe): CandleQueryParams {
  switch (timeframe) {
    case '1m':
      return { timeframe: '1m', limit: 240 };
    case '5m':
      return { timeframe: '5m', limit: 240 };
    case '15m':
      return { timeframe: '15m', limit: 240 };
    case '30m':
      return { timeframe: '30m', limit: 240 };
    case '1h':
      return { timeframe: '1h', limit: 240 };
    case '4h':
      return { timeframe: '4h', limit: 240 };
    case '1d':
      return { timeframe: '1d', limit: 180 };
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

  const bids = mapLevels(envelope.data?.bids, PERP_ORDERBOOK_DEPTH);
  const asks = mapLevels(envelope.data?.asks, PERP_ORDERBOOK_DEPTH);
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
  const candleTimestamps: number[] = [];

  for (const row of sortedRawCandles) {
    const open = Number(row.open ?? row.markOpen ?? row.o);
    const high = Number(row.high ?? row.markHigh ?? row.h);
    const low = Number(row.low ?? row.markLow ?? row.l);
    const close = Number(row.close ?? row.markClose ?? row.c);
    const rawTs = Number(row.time ?? row.timestamp ?? 0);

    if (
      Number.isFinite(open) &&
      Number.isFinite(high) &&
      Number.isFinite(low) &&
      Number.isFinite(close) &&
      close > 0
    ) {
      candles.push({ open, high, low, close });
      candleTimestamps.push(normalizeEpochMs(rawTs));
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

  const resolvedMaxLeverage = Math.max(
    0,
    ...(meta?.leverageTiers ?? []).map((tier) =>
      tier.maxLeverage !== undefined && Number.isFinite(tier.maxLeverage)
        ? tier.maxLeverage
        : 0,
    ),
  );

  const detail: PerpMarketDetail = {
    symbol,
    name: meta?.metadata?.name ?? symbol,
    description:
      meta?.metadata?.description ??
      `${symbol}-PERP perpetual futures market on Solana.`,
    assetClass: meta?.metadata?.assetClass ?? 'crypto',
    logoUri: meta?.metadata?.logoUri ?? undefined,
    markPrice,
    changePercent: Number.isFinite(changePercent) ? changePercent : 0,
    changeAmountUsd: Number.isFinite(changeAmountUsd) ? changeAmountUsd : 0,
    fundingRateHourlyPct: Number.isFinite(latestFundingRate) ? latestFundingRate / 100 : 0,
    maxLeverage: resolvedMaxLeverage > 0 ? resolvedMaxLeverage : 20,
    takerFeePct: (meta?.takerFee ?? 0.00035) * 100,
    makerFeePct: (meta?.makerFee ?? 0.00005) * 100,
    candles,
    candleTimestamps,
    prices,
  };

  detailCache.set(cacheKey, {
    detail,
    orderbook,
    expiresAtMs: Date.now() + DETAIL_CACHE_TTL_MS,
  });

  return { detail, orderbook };
}

interface TraderStateEnvelope {
  success?: boolean;
  data?: StreamPayload;
}

export async function fetchPerpPositions(): Promise<PerpPositionDto[]> {
  const envelope = await apiClient.request<TraderStateEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.perps.traderState,
    auth: true,
    parse: parseJsonBody<TraderStateEnvelope>,
  });

  if (envelope.data === undefined) {
    return [];
  }

  return parsePhoenixTraderStatePositions(envelope.data) ?? [];
}

interface BuiltPerpOrderEnvelope {
  success?: boolean;
  data?: {
    transaction?: string;
    serializedTransaction?: string;
    signature?: string;
  };
}

interface TraderCapabilityCheckEnvelope {
  success?: boolean;
  data?: {
    registered?: boolean;
    traderState?: StreamPayload | null;
    snapshot?: {
      capabilities?: {
        state?: string;
      };
    };
  };
}

export async function isPerpTraderRegistered(): Promise<boolean> {
  const envelope = await apiClient.request<TraderCapabilityCheckEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.perps.traderState,
    auth: true,
    parse: parseJsonBody<TraderCapabilityCheckEnvelope>,
  });

  if (envelope.data === undefined) {
    return false;
  }

  if (envelope.data.registered === false || envelope.data.traderState === null) {
    return false;
  }

  return envelope.data.snapshot?.capabilities?.state !== 'uninitialized';
}

export async function prepareRegisterPerpTraderTx(): Promise<{
  readonly transactionBase64: string;
}> {
  const envelope = await apiClient.request<
    BuiltPerpOrderEnvelope,
    { readonly maxPositions: number }
  >({
    method: 'POST',
    path: Endpoints.perps.registerBuild,
    body: { maxPositions: 64 },
    auth: true,
    retry: false,
    parse: parseJsonBody<BuiltPerpOrderEnvelope>,
  });

  const txBase64 = envelope.data?.transaction ?? envelope.data?.serializedTransaction;

  if (!txBase64) {
    throw new Error('Perpetuals account setup did not return a transaction.');
  }

  return { transactionBase64: txBase64 };
}

export async function submitRegisterPerpTraderTx(
  signedTransactionBase64: string,
): Promise<{ readonly signature: string }> {
  const envelope = await apiClient.request<
    BuiltPerpOrderEnvelope,
    { readonly transaction: string }
  >({
    method: 'POST',
    path: Endpoints.perps.registerSubmit,
    body: { transaction: signedTransactionBase64 },
    auth: true,
    retry: false,
    parse: parseJsonBody<BuiltPerpOrderEnvelope>,
  });

  return {
    signature: envelope.data?.signature ?? 'phoenix_registered',
  };
}

export async function prepareOpenPerpOrder(input: {
  readonly symbol: string;
  readonly side: 'buy' | 'sell';
  readonly orderType: 'market' | 'limit';
  readonly size: string;
  readonly price?: string;
  readonly leverage: number;
  readonly collateralUsdc: string;
}): Promise<{ readonly transactionBase64: string }> {
  const normalized = normalizePerpSymbol(input.symbol);
  const symbolParam = `${normalized}-PERP`;

  if (input.orderType === 'limit') {
    if (!input.price || Number(input.price) <= 0) {
      throw new Error('Enter a valid limit price.');
    }

    const envelope = await apiClient.request<
      BuiltPerpOrderEnvelope,
      {
        readonly symbol: string;
        readonly side: 'buy' | 'sell';
        readonly price: string;
        readonly size: string;
        readonly leverage: number;
        readonly collateralUsdc: string;
        readonly depositFromWallet: true;
        readonly reduceOnly: false;
      }
    >({
      method: 'POST',
      path: Endpoints.perps.limitOrder,
      body: {
        symbol: symbolParam,
        side: input.side,
        price: input.price,
        size: input.size,
        leverage: input.leverage,
        collateralUsdc: input.collateralUsdc,
        depositFromWallet: true,
        reduceOnly: false,
      },
      auth: true,
      retry: false,
      parse: parseJsonBody<BuiltPerpOrderEnvelope>,
    });

    const txBase64 = envelope.data?.transaction ?? envelope.data?.serializedTransaction;

    if (!txBase64) {
      throw new Error('Perpetuals limit order builder did not return a transaction.');
    }

    return { transactionBase64: txBase64 };
  }

  const envelope = await apiClient.request<
    BuiltPerpOrderEnvelope,
    {
      readonly symbol: string;
      readonly side: 'buy' | 'sell';
      readonly size: string;
      readonly leverage: number;
      readonly collateralUsdc: string;
      readonly depositFromWallet: true;
      readonly reduceOnly: false;
    }
  >({
    method: 'POST',
    path: Endpoints.perps.marketOrder,
    body: {
      symbol: symbolParam,
      side: input.side,
      size: input.size,
      leverage: input.leverage,
      collateralUsdc: input.collateralUsdc,
      depositFromWallet: true,
      reduceOnly: false,
    },
    auth: true,
    retry: false,
    parse: parseJsonBody<BuiltPerpOrderEnvelope>,
  });

  const txBase64 = envelope.data?.transaction ?? envelope.data?.serializedTransaction;

  if (!txBase64) {
    throw new Error('Perpetuals market order builder did not return a transaction.');
  }

  return { transactionBase64: txBase64 };
}

export async function preparePerpStopLossOrder(input: {
  readonly symbol: string;
  readonly side: 'buy' | 'sell';
  readonly triggerPrice: string;
  readonly size: string;
}): Promise<{ readonly transactionBase64: string }> {
  const normalized = normalizePerpSymbol(input.symbol);
  const symbolParam = `${normalized}-PERP`;

  const envelope = await apiClient.request<
    BuiltPerpOrderEnvelope,
    {
      readonly symbol: string;
      readonly side: 'buy' | 'sell';
      readonly triggerPrice: string;
      readonly size: string;
    }
  >({
    method: 'POST',
    path: Endpoints.perps.stopLossOrder,
    body: {
      symbol: symbolParam,
      side: input.side,
      triggerPrice: input.triggerPrice,
      size: input.size,
    },
    auth: true,
    retry: false,
    parse: parseJsonBody<BuiltPerpOrderEnvelope>,
  });

  const txBase64 = envelope.data?.transaction ?? envelope.data?.serializedTransaction;

  if (!txBase64) {
    throw new Error('Perpetuals stop-loss builder did not return a transaction.');
  }

  return { transactionBase64: txBase64 };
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
    throw new Error('No close transaction was returned.');
  }

  return { transactionBase64: txBase64 };
}
