import type { CandleData } from '@/features/token-details/domain/tokenTypes';
import type { PerpSide, PerpTimeframe } from './perpTypes';

export type AutoCloseTargetKind = 'tp' | 'sl';

export type AutoCloseInputUnit = 'percent' | 'price';

export type AutoCloseTimeframe = PerpTimeframe;

export type PriceDomain = {
  readonly min: number;
  readonly max: number;
};

const MIN_SPAN_RATIO = 0.08;

const DOMAIN_PADDING_RATIO = 0.22;

/** Downward targets (Long SL / Short TP) must stay strictly above $0 (up to -99.9%). */
const MAX_DOWNWARD_PCT = 99.9;

/** Upward targets (Long TP / Short SL) have no artificial 95% ceiling (up to +100,000% / 1001x). */
const MAX_UPWARD_PCT = 100_000;

export function targetMovesUp(side: PerpSide, kind: AutoCloseTargetKind): boolean {
  return (side === 'long' && kind === 'tp') || (side === 'short' && kind === 'sl');
}

export function computePriceDomain(params: {
  prices: readonly number[];
  candles: readonly CandleData[];
  entryPrice: number;
  tpPrice: number | null;
  slPrice: number | null;
}): PriceDomain {
  const safeEntry =
    Number.isFinite(params.entryPrice) && params.entryPrice > 0 ? params.entryPrice : 100;

  let rawMin = safeEntry * (1 - MIN_SPAN_RATIO * 0.5);
  let rawMax = safeEntry * (1 + MIN_SPAN_RATIO * 0.5);

  for (const price of params.prices) {
    if (Number.isFinite(price) && price > 0) {
      if (price < rawMin) {
        rawMin = price;
      }

      if (price > rawMax) {
        rawMax = price;
      }
    }
  }

  for (const candle of params.candles) {
    if (Number.isFinite(candle.low) && candle.low > 0 && candle.low < rawMin) {
      rawMin = candle.low;
    }

    if (Number.isFinite(candle.high) && candle.high > 0 && candle.high > rawMax) {
      rawMax = candle.high;
    }
  }

  if (params.tpPrice !== null && Number.isFinite(params.tpPrice) && params.tpPrice > 0) {
    rawMin = Math.min(rawMin, params.tpPrice);
    rawMax = Math.max(rawMax, params.tpPrice);
  }

  if (params.slPrice !== null && Number.isFinite(params.slPrice) && params.slPrice > 0) {
    rawMin = Math.min(rawMin, params.slPrice);
    rawMax = Math.max(rawMax, params.slPrice);
  }

  const baseSpan = Math.max(rawMax - rawMin, safeEntry * MIN_SPAN_RATIO);
  const pad = baseSpan * DOMAIN_PADDING_RATIO;
  const min = Math.max(safeEntry * 0.001, rawMin - pad);
  const max = Math.max(min + safeEntry * 0.02, rawMax + pad);

  return { min, max };
}

export function priceToY(
  price: number,
  domain: PriceDomain,
  plotHeight: number,
  topInset: number,
): number {
  const span = domain.max - domain.min;

  if (span <= 0 || plotHeight <= 0) {
    return topInset + plotHeight * 0.5;
  }

  const normalized = (price - domain.min) / span;
  const clamped = Math.min(1, Math.max(0, normalized));

  return topInset + (1 - clamped) * plotHeight;
}

export function yToPrice(
  y: number,
  domain: PriceDomain,
  plotHeight: number,
  topInset: number,
): number {
  const span = domain.max - domain.min;

  if (span <= 0 || plotHeight <= 0) {
    return (domain.min + domain.max) * 0.5;
  }

  const ratio = 1 - (y - topInset) / plotHeight;
  const clamped = Math.min(1, Math.max(0, ratio));

  return domain.min + clamped * span;
}

export function pctToTargetPrice(
  entryPrice: number,
  pctMagnitude: number,
  side: PerpSide,
  kind: AutoCloseTargetKind,
): number {
  if (!Number.isFinite(entryPrice) || entryPrice <= 0) {
    return 0;
  }

  const movesUp = targetMovesUp(side, kind);
  const maxCap = movesUp ? MAX_UPWARD_PCT : MAX_DOWNWARD_PCT;
  const safePct = Math.min(maxCap, Math.max(0.05, Math.abs(pctMagnitude)));
  const multiplier = movesUp ? 1 + safePct / 100 : Math.max(0.001, 1 - safePct / 100);

  return entryPrice * multiplier;
}

export function clampTargetPriceForSide(
  entryPrice: number,
  rawPrice: number,
  side: PerpSide,
  kind: AutoCloseTargetKind,
): number {
  if (!Number.isFinite(entryPrice) || entryPrice <= 0 || !Number.isFinite(rawPrice) || rawPrice <= 0) {
    return entryPrice;
  }

  const movesUp = targetMovesUp(side, kind);

  if (movesUp) {
    const minUp = entryPrice * 1.0005;
    const maxUp = entryPrice * (1 + MAX_UPWARD_PCT / 100);

    return Math.min(maxUp, Math.max(minUp, rawPrice));
  }

  const maxDown = entryPrice * 0.9995;
  const minDown = entryPrice * 0.001;

  return Math.max(minDown, Math.min(maxDown, rawPrice));
}

export function targetPriceToPct(
  entryPrice: number,
  targetPrice: number,
  side: PerpSide,
  kind: AutoCloseTargetKind,
): number {
  if (
    !Number.isFinite(entryPrice) ||
    entryPrice <= 0 ||
    !Number.isFinite(targetPrice) ||
    targetPrice <= 0
  ) {
    return 0;
  }

  const rawDeltaPct = ((targetPrice - entryPrice) / entryPrice) * 100;
  const movesUp = targetMovesUp(side, kind);
  const directional = movesUp ? rawDeltaPct : -rawDeltaPct;
  const maxCap = movesUp ? MAX_UPWARD_PCT : MAX_DOWNWARD_PCT;

  return Math.min(maxCap, Math.max(0.05, directional));
}

/**
 * Sanitizes draft text while allowing convenient `k` / `m` magnitude suffixes in dollar price mode
 * (e.g. `"90k"` or `"90000"` -> `$90,000.00`).
 */
export function sanitizeTargetDraftText(raw: string, unit: AutoCloseInputUnit): string {
  const stripped = raw.replace(/[$,%\s,+]/gu, '').replace(/^-+/u, '');
  const match = /^(\d*)(?:\.(\d*))?([kKmM])?/u.exec(stripped);

  if (!match) {
    return '';
  }

  const intPart = match[1] ?? '';
  const fracPart = match[2];
  const suffix = unit === 'price' && match[3] ? match[3].toLowerCase() : '';
  const maxDecimals = unit === 'percent' ? 2 : 6;

  if (intPart.length === 0 && fracPart === undefined) {
    return '';
  }

  const normalizedInt =
    intPart.length > 1 ? intPart.replace(/^0+(?=\d)/u, '') : intPart || '0';

  if (fracPart !== undefined) {
    return `${normalizedInt}.${fracPart.slice(0, maxDecimals)}${suffix}`;
  }

  return `${normalizedInt}${suffix}`;
}

export function parseTargetDraftNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(/[$,%\s,+]/gu, '');

  if (trimmed.length === 0) {
    return null;
  }

  const match = /^(\d+(?:\.\d*)?|\.\d+)([kKmM])?$/u.exec(trimmed);

  if (!match) {
    return null;
  }

  const base = Number(match[1]);

  if (!Number.isFinite(base) || base <= 0) {
    return null;
  }

  const suffix = match[2]?.toLowerCase();
  const multiplier = suffix === 'k' ? 1_000 : suffix === 'm' ? 1_000_000 : 1;
  const value = base * multiplier;

  return Number.isFinite(value) && value > 0 ? value : null;
}

export function computeAutoClosePnl(params: {
  notionalUsd: number;
  entryPrice: number;
  targetPrice: number | null;
  side: PerpSide;
  kind: AutoCloseTargetKind;
}): number {
  const { notionalUsd, entryPrice, targetPrice, side, kind } = params;

  if (
    targetPrice === null ||
    !Number.isFinite(notionalUsd) ||
    notionalUsd <= 0 ||
    !Number.isFinite(entryPrice) ||
    entryPrice <= 0
  ) {
    return 0;
  }

  const pct = targetPriceToPct(entryPrice, targetPrice, side, kind);

  return notionalUsd * (pct / 100);
}

export function formatAutoClosePrice(price: number): string {
  if (!Number.isFinite(price) || price <= 0) {
    return '$0.00';
  }

  if (price >= 1_000) {
    return `$${price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  if (price >= 1) {
    return `$${price.toFixed(2)}`;
  }

  if (price >= 0.01) {
    return `$${price.toFixed(4)}`;
  }

  return `$${price.toFixed(6)}`;
}

export function formatPriceInputRaw(price: number): string {
  if (!Number.isFinite(price) || price <= 0) {
    return '';
  }

  if (price >= 1) {
    return price.toFixed(2);
  }

  if (price >= 0.01) {
    return price.toFixed(4);
  }

  return price.toFixed(6);
}

export function formatSignedPercent(
  pctMagnitude: number | null,
  kind: AutoCloseTargetKind,
): string {
  if (pctMagnitude === null || !Number.isFinite(pctMagnitude) || pctMagnitude <= 0) {
    return 'Not set';
  }

  const sign = kind === 'tp' ? '+' : '-';

  return `${sign}${pctMagnitude.toFixed(1)}%`;
}

export function getTimeAxisLabels(
  timeframe: AutoCloseTimeframe,
): readonly [string, string, string] {
  switch (timeframe) {
    case '1m':
      return ['-45m', '-20m', 'Now'];
    case '5m':
      return ['-3h', '-1.5h', 'Now'];
    case '15m':
      return ['-9h', '-4h', 'Now'];
    case '30m':
      return ['-18h', '-9h', 'Now'];
    case '1h':
      return ['-36h', '-18h', 'Now'];
    case '4h':
      return ['5d ago', '3d ago', 'Today'];
    case '1d':
      return ['3w ago', '2w ago', 'Today'];
  }
}
