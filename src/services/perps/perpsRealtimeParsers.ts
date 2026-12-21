import { z } from 'zod';

import {
  PERP_ORDERBOOK_DEPTH,
  type PerpOrderbook,
  type PerpOrderbookLevel,
  type PerpTradeFill,
} from '@/features/perps/domain/perpTypes';
import type { CandleData } from '@/features/token-details/domain/tokenTypes';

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

export interface PerpLiveCandleTick {
  readonly timestampMs: number;
  readonly candle: CandleData;
  readonly closePrice: number;
}

export interface PerpLiveStatsPatch {
  readonly symbol: string;
  readonly markPrice?: number;
  readonly oraclePrice?: number;
  readonly openInterestUsd?: number;
  readonly dayVolumeUsd?: number;
  readonly fundingRateHourlyPct?: number;
  readonly prevDayMarkPrice?: number;
}

export type StreamJsonValue =
  | string
  | number
  | boolean
  | null
  | readonly StreamJsonValue[]
  | { readonly [key: string]: StreamJsonValue };

export type StreamPayload = { readonly [key: string]: StreamJsonValue };

const DEFAULT_BOOK_DEPTH = PERP_ORDERBOOK_DEPTH;

const numericValueSchema = z
  .union([z.number(), z.string()])
  .transform((val) => Number(val))
  .refine((val) => Number.isFinite(val));

const bookLevelTupleSchema = z.tuple([numericValueSchema, numericValueSchema]);

const bookLevelObjectSchema = z.object({
  price: numericValueSchema.optional(),
  px: numericValueSchema.optional(),
  size: numericValueSchema.optional(),
  sz: numericValueSchema.optional(),
  qty: numericValueSchema.optional(),
});

const l2BookFrameSchema = z.object({
  coin: z.string().optional(),
  symbol: z.string().optional(),
  mid: numericValueSchema.optional(),
  bids: z.array(z.union([bookLevelTupleSchema, bookLevelObjectSchema])).optional(),
  asks: z.array(z.union([bookLevelTupleSchema, bookLevelObjectSchema])).optional(),
});

const fillRecordSchema = z.object({
  marketSymbol: z.string().optional(),
  baseQty: numericValueSchema.optional(),
  size: numericValueSchema.optional(),
  qty: numericValueSchema.optional(),
  quoteQty: numericValueSchema.optional(),
  price: numericValueSchema,
  side: z.string().optional(),
  timestamp: z.union([z.string(), z.number()]).optional(),
  transactionSignature: z.string().optional(),
});

const fillsFrameSchema = z.object({
  symbol: z.string().optional(),
  fills: z.array(fillRecordSchema),
});

const candleBarSchema = z.object({
  time: numericValueSchema.optional(),
  timestamp: numericValueSchema.optional(),
  open: numericValueSchema.optional(),
  high: numericValueSchema.optional(),
  low: numericValueSchema.optional(),
  close: numericValueSchema.optional(),
  markOpen: numericValueSchema.optional(),
  markHigh: numericValueSchema.optional(),
  markLow: numericValueSchema.optional(),
  markClose: numericValueSchema.optional(),
  o: numericValueSchema.optional(),
  h: numericValueSchema.optional(),
  l: numericValueSchema.optional(),
  c: numericValueSchema.optional(),
});

const candleFrameSchema = z.object({
  candle: candleBarSchema.optional(),
  time: numericValueSchema.optional(),
  timestamp: numericValueSchema.optional(),
  open: numericValueSchema.optional(),
  high: numericValueSchema.optional(),
  low: numericValueSchema.optional(),
  close: numericValueSchema.optional(),
  markOpen: numericValueSchema.optional(),
  markHigh: numericValueSchema.optional(),
  markLow: numericValueSchema.optional(),
  markClose: numericValueSchema.optional(),
  o: numericValueSchema.optional(),
  h: numericValueSchema.optional(),
  l: numericValueSchema.optional(),
  c: numericValueSchema.optional(),
});

const allMidsFrameSchema = z.object({
  mids: z.record(z.string(), numericValueSchema),
});

const marketStatEntrySchema = z.object({
  symbol: z.string(),
  markPrice: numericValueSchema.optional(),
  midPrice: numericValueSchema.optional(),
  oraclePrice: numericValueSchema.optional(),
  openInterest: numericValueSchema.optional(),
  dayVolumeUsd: numericValueSchema.optional(),
  prevDayMarkPrice: numericValueSchema.optional(),
  currentFundingRate: numericValueSchema.optional(),
});

const marketStatsFrameSchema = z.object({
  stats: z.array(marketStatEntrySchema),
});

const rawPositionSchema = z.object({
  symbol: z.string().optional(),
  market: z.string().optional(),
  marketSymbol: z.string().optional(),
  side: z.string().optional(),
  size: numericValueSchema.optional(),
  baseSize: numericValueSchema.optional(),
  baseLots: numericValueSchema.optional(),
  notionalUsd: numericValueSchema.optional(),
  entryPrice: numericValueSchema.optional(),
  avgEntryPrice: numericValueSchema.optional(),
  markPrice: numericValueSchema.optional(),
  unrealizedPnlUsd: numericValueSchema.optional(),
  unrealizedPnl: numericValueSchema.optional(),
  leverage: numericValueSchema.optional(),
});

const subaccountSchema = z.object({
  positions: z.array(rawPositionSchema).optional(),
});

const traderStateContainerSchema = z.object({
  positions: z.array(rawPositionSchema).optional(),
  subaccounts: z.array(subaccountSchema).optional(),
});

const traderStateFrameSchema = z.object({
  positions: z.array(rawPositionSchema).optional(),
  subaccounts: z.array(subaccountSchema).optional(),
  snapshot: traderStateContainerSchema.optional(),
  traderState: traderStateContainerSchema.optional(),
});

type RawBookLevelEntry =
  | z.infer<typeof bookLevelTupleSchema>
  | z.infer<typeof bookLevelObjectSchema>;

export function normalizePerpCoin(raw: string): string {
  return raw.trim().replace(/-USD$/iu, '').replace(/-PERP$/iu, '').toUpperCase();
}

export function normalizeEpochMs(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) {
    return Date.now();
  }

  return raw < 1_000_000_000_000 ? Math.round(raw * 1_000) : Math.round(raw);
}

function parseBookLevels(
  raw: readonly RawBookLevelEntry[] | undefined,
  limit = DEFAULT_BOOK_DEPTH,
): PerpOrderbookLevel[] {
  if (raw === undefined) {
    return [];
  }

  const levels: PerpOrderbookLevel[] = [];
  let runningTotal = 0;

  for (const row of raw) {
    if (levels.length >= limit) {
      break;
    }

    const price = Array.isArray(row) ? row[0] : (row.price ?? row.px);
    const size = Array.isArray(row) ? row[1] : (row.size ?? row.sz ?? row.qty);

    if (price === undefined || size === undefined || price <= 0 || size <= 0) {
      continue;
    }

    runningTotal += size;
    levels.push({ price, size, total: runningTotal });
  }

  return levels;
}

/**
 * Parses a live Phoenix Trade `l2Book` WebSocket frame:
 * `{ channel: "l2Book", coin: "SOL", bids: [[price, size], ...], asks: [[price, size], ...] }`.
 */
export function parsePhoenixL2BookMessage(
  payload: StreamPayload,
  fallbackSymbol: string,
  depth = DEFAULT_BOOK_DEPTH,
): PerpOrderbook | null {
  const parsed = l2BookFrameSchema.safeParse(payload);

  if (!parsed.success) {
    return null;
  }

  const bids = parseBookLevels(parsed.data.bids, depth);
  const asks = parseBookLevels(parsed.data.asks, depth);

  if (bids.length === 0 && asks.length === 0) {
    return null;
  }

  const symbol = normalizePerpCoin(parsed.data.coin ?? parsed.data.symbol ?? fallbackSymbol);
  const bestBid = bids[0]?.price ?? 0;
  const bestAsk = asks[0]?.price ?? 0;
  const midFromPayload = parsed.data.mid;

  const midPrice =
    bestBid > 0 && bestAsk > 0
      ? (bestBid + bestAsk) / 2
      : midFromPayload !== undefined && midFromPayload > 0
        ? midFromPayload
        : bestBid || bestAsk;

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

function resolveFillTimestampMs(rawTimestamp: string | number | undefined): number {
  if (rawTimestamp === undefined) {
    return Date.now();
  }

  const asNumber = z.number().safeParse(rawTimestamp);

  if (asNumber.success) {
    return normalizeEpochMs(asNumber.data);
  }

  const asString = z.string().safeParse(rawTimestamp);

  if (!asString.success) {
    return Date.now();
  }

  const parsedMs = Date.parse(asString.data);

  return Number.isFinite(parsedMs) && parsedMs > 0 ? parsedMs : Date.now();
}

/**
 * Parses a live Phoenix Trade `fills` WebSocket frame:
 * `{ channel: "fills", symbol: "SOL", fills: [{ marketSymbol, baseQty, quoteQty, price, timestamp, transactionSignature }] }`.
 */
export function parsePhoenixFillsMessage(
  payload: StreamPayload,
  fallbackSymbol: string,
): PerpTradeFill[] {
  const parsed = fillsFrameSchema.safeParse(payload);

  if (!parsed.success) {
    return [];
  }

  const defaultSymbol = normalizePerpCoin(parsed.data.symbol ?? fallbackSymbol);
  const fills: PerpTradeFill[] = [];

  for (let i = 0; i < parsed.data.fills.length; i += 1) {
    const rec = parsed.data.fills[i];
    const price = rec.price;
    const rawBaseQty = rec.baseQty ?? rec.size ?? rec.qty;

    if (price <= 0 || rawBaseQty === undefined || rawBaseQty === 0) {
      continue;
    }

    const sizeBase = Math.abs(rawBaseQty);
    const rawQuoteQty = rec.quoteQty;

    const notionalUsd =
      rawQuoteQty !== undefined && rawQuoteQty !== 0 ? Math.abs(rawQuoteQty) : sizeBase * price;

    const lowerSide = rec.side?.toLowerCase();

    const side: 'buy' | 'sell' =
      lowerSide !== undefined
        ? lowerSide === 'sell' || lowerSide === 'ask'
          ? 'sell'
          : 'buy'
        : rawBaseQty < 0
          ? 'sell'
          : 'buy';

    const timestampMs = resolveFillTimestampMs(rec.timestamp);

    const signature =
      rec.transactionSignature !== undefined && rec.transactionSignature.length > 0
        ? rec.transactionSignature
        : undefined;

    const symbol = normalizePerpCoin(rec.marketSymbol ?? defaultSymbol);
    const id = `${signature ?? 'fill'}:${timestampMs}:${price}:${rawBaseQty}:${i}`;

    fills.push({
      id,
      symbol,
      side,
      price,
      sizeBase,
      notionalUsd,
      timestampMs,
      signature,
    });
  }

  return fills;
}

/**
 * Parses a live Phoenix Trade `candle` WebSocket frame:
 * `{ channel: "candle", symbol: "SOL", timeframe: "1m", candle: { time, open, high, low, close, markOpen, ... } }`.
 */
export function parsePhoenixCandleMessage(payload: StreamPayload): PerpLiveCandleTick | null {
  const parsed = candleFrameSchema.safeParse(payload);

  if (!parsed.success) {
    return null;
  }

  const source = parsed.data.candle ?? parsed.data;
  const open = source.open ?? source.markOpen ?? source.o;
  const high = source.high ?? source.markHigh ?? source.h;
  const low = source.low ?? source.markLow ?? source.l;
  const close = source.close ?? source.markClose ?? source.c;

  if (
    open === undefined ||
    high === undefined ||
    low === undefined ||
    close === undefined ||
    close <= 0
  ) {
    return null;
  }

  const rawTime = source.time ?? source.timestamp;
  const timestampMs = rawTime !== undefined ? normalizeEpochMs(rawTime) : Date.now();

  return {
    timestampMs,
    candle: { open, high, low, close },
    closePrice: close,
  };
}

/**
 * Parses a live Phoenix Trade `allMids` WebSocket frame:
 * `{ channel: "allMids", mids: { SOL: 55.195, BTC: 44459.5, ... } }`.
 */
export function parsePhoenixAllMidsMessage(
  payload: StreamPayload,
): Record<string, number> | null {
  const parsed = allMidsFrameSchema.safeParse(payload);

  if (!parsed.success) {
    return null;
  }

  const mids: Record<string, number> = {};
  let count = 0;

  for (const [rawKey, price] of Object.entries(parsed.data.mids)) {
    if (price > 0) {
      mids[normalizePerpCoin(rawKey)] = price;
      count += 1;
    }
  }

  return count > 0 ? mids : null;
}

/**
 * Parses a live Phoenix Trade `marketStatsV2` WebSocket frame for a specific market symbol.
 */
export function parsePhoenixMarketStatsMessage(
  payload: StreamPayload,
  targetSymbol: string,
): PerpLiveStatsPatch | null {
  const parsed = marketStatsFrameSchema.safeParse(payload);

  if (!parsed.success) {
    return null;
  }

  const normalizedTarget = normalizePerpCoin(targetSymbol);

  for (const rec of parsed.data.stats) {
    if (normalizePerpCoin(rec.symbol) !== normalizedTarget) {
      continue;
    }

    const markPrice = rec.markPrice ?? rec.midPrice;
    const oraclePrice = rec.oraclePrice;
    const openInterestBase = rec.openInterest;
    const dayVolumeUsd = rec.dayVolumeUsd;
    const prevDayMarkPrice = rec.prevDayMarkPrice;
    const currentFundingRate = rec.currentFundingRate;

    // Phoenix `openInterest` is reported in base units; convert to USD when markPrice is known.
    const openInterestUsd =
      openInterestBase !== undefined && markPrice !== undefined && markPrice > 0
        ? openInterestBase * markPrice
        : undefined;

    return {
      symbol: normalizedTarget,
      markPrice,
      oraclePrice,
      openInterestUsd,
      dayVolumeUsd,
      prevDayMarkPrice,
      fundingRateHourlyPct:
        currentFundingRate !== undefined ? currentFundingRate * 100 : undefined,
    };
  }

  return null;
}

function appendContainerPositions(
  container: z.infer<typeof traderStateContainerSchema> | undefined,
  out: z.infer<typeof rawPositionSchema>[],
): boolean {
  if (container === undefined) {
    return false;
  }

  let found = false;

  if (container.positions !== undefined) {
    found = true;
    out.push(...container.positions);
  }

  if (container.subaccounts !== undefined) {
    found = true;

    for (const sub of container.subaccounts) {
      if (sub.positions !== undefined) {
        out.push(...sub.positions);
      }
    }
  }

  return found;
}

/**
 * Parses Phoenix Trade `traderState` payloads (both HTTP `/v1/trader/state/:authority`
 * and live WebSocket `traderState` snapshot/update frames).
 * Returns `null` if the payload does not carry a positions/subaccounts snapshot
 * so partial delta frames never wipe existing positions.
 */
export function parsePhoenixTraderStatePositions(
  payload: StreamPayload,
): PerpPositionDto[] | null {
  const parsed = traderStateFrameSchema.safeParse(payload);

  if (!parsed.success) {
    return null;
  }

  const rawList: z.infer<typeof rawPositionSchema>[] = [];
  const hasRoot = appendContainerPositions(parsed.data, rawList);
  const hasSnapshot = appendContainerPositions(parsed.data.snapshot, rawList);
  const hasNested = appendContainerPositions(parsed.data.traderState, rawList);

  if (!hasRoot && !hasSnapshot && !hasNested) {
    return null;
  }

  const positions: PerpPositionDto[] = [];

  for (let idx = 0; idx < rawList.length; idx += 1) {
    const item = rawList[idx];
    const rawSize = item.size ?? item.baseSize ?? item.baseLots ?? 0;

    if (rawSize === 0) {
      continue;
    }

    const symbol = normalizePerpCoin(item.symbol ?? item.market ?? item.marketSymbol ?? 'SOL');
    const sideStr = item.side?.toLowerCase() ?? '';
    const side: 'long' | 'short' = sideStr === 'short' || rawSize < 0 ? 'short' : 'long';
    const sizeBase = Math.abs(rawSize);
    const entryPrice = item.entryPrice ?? item.avgEntryPrice ?? 0;
    const markPrice = item.markPrice ?? entryPrice;
    const notionalUsd = Math.abs(item.notionalUsd ?? sizeBase * markPrice);
    const pnlRaw = item.unrealizedPnlUsd ?? item.unrealizedPnl;

    const computedPnl =
      entryPrice > 0 && markPrice > 0
        ? (side === 'long' ? markPrice - entryPrice : entryPrice - markPrice) * sizeBase
        : 0;

    const leverageRaw = item.leverage;

    positions.push({
      id: `${symbol}-${side}-${idx}`,
      symbol,
      side,
      sizeBase,
      notionalUsd,
      entryPrice,
      markPrice,
      unrealizedPnlUsd: pnlRaw ?? computedPnl,
      leverage: leverageRaw !== undefined && leverageRaw > 0 ? leverageRaw : undefined,
    });
  }

  return positions;
}

/**
 * Recomputes live `markPrice`, `notionalUsd`, and `unrealizedPnlUsd` for open
 * perp positions from a live `allMids` price tick without re-fetching HTTP.
 */
export function applyLiveMidsToPerpPositions(
  positions: readonly PerpPositionDto[],
  mids: Readonly<Record<string, number>>,
): PerpPositionDto[] {
  if (positions.length === 0) {
    return [];
  }

  let changed = false;

  const updated = positions.map((pos) => {
    const liveMid = mids[normalizePerpCoin(pos.symbol)];

    if (liveMid === undefined || !Number.isFinite(liveMid) || liveMid <= 0) {
      return pos;
    }

    if (liveMid === pos.markPrice) {
      return pos;
    }

    changed = true;

    const notionalUsd = pos.sizeBase * liveMid;

    const unrealizedPnlUsd =
      pos.entryPrice > 0
        ? (pos.side === 'long' ? liveMid - pos.entryPrice : pos.entryPrice - liveMid) *
          pos.sizeBase
        : pos.unrealizedPnlUsd;

    return {
      ...pos,
      markPrice: liveMid,
      notionalUsd,
      unrealizedPnlUsd,
    };
  });

  return changed ? updated : positions.slice();
}
