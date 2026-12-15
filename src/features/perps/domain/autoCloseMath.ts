import type { CandleData } from '@/features/token-details/domain/tokenTypes';
import type { PerpSide } from './perpTypes';

export type AutoCloseTargetKind = 'tp' | 'sl';

export type AutoCloseInputUnit = 'percent' | 'price';

export type AutoCloseTimeframe = 'LIVE' | '1D' | '1W' | '1M';

export type PriceDomain = {
  readonly min: number;
  readonly max: number;
};

const MIN_SPAN_RATIO = 0.08;

const DOMAIN_PADDING_RATIO = 0.22;

const MAX_SL_PCT = 95;

const MAX_TP_PCT = 500;

export function computePriceDomain(params: {
  prices: readonly number[];
  candles: readonly CandleData[];
  entryPrice: number;
  tpPrice: number | null;
  slPrice: number | null;
}): PriceDomain {
  const safeEntry = Number.isFinite(params.entryPrice) && params.entryPrice > 0 ? params.entryPrice : 100;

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
  const min = Math.max(safeEntry * 0.01, rawMin - pad);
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

  const maxCap = kind === 'sl' ? MAX_SL_PCT : MAX_TP_PCT;
  const safePct = Math.min(maxCap, Math.max(0.05, Math.abs(pctMagnitude)));
  const movesUp = (side === 'long' && kind === 'tp') || (side === 'short' && kind === 'sl');
  const multiplier = movesUp ? 1 + safePct / 100 : Math.max(0.01, 1 - safePct / 100);

  return entryPrice * multiplier;
}

export function targetPriceToPct(
  entryPrice: number,
  targetPrice: number,
  side: PerpSide,
  kind: AutoCloseTargetKind,
): number {
  if (!Number.isFinite(entryPrice) || entryPrice <= 0 || !Number.isFinite(targetPrice) || targetPrice <= 0) {
    return 0;
  }

  const rawDeltaPct = ((targetPrice - entryPrice) / entryPrice) * 100;

  const directional =
    kind === 'tp'
      ? side === 'long'
        ? rawDeltaPct
        : -rawDeltaPct
      : side === 'long'
        ? -rawDeltaPct
        : rawDeltaPct;

  const maxCap = kind === 'sl' ? MAX_SL_PCT : MAX_TP_PCT;

  return Math.min(maxCap, Math.max(0.05, directional));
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

export function formatSignedPercent(pctMagnitude: number | null, kind: AutoCloseTargetKind): string {
  if (pctMagnitude === null || !Number.isFinite(pctMagnitude) || pctMagnitude <= 0) {
    return 'Not set';
  }

  const sign = kind === 'tp' ? '+' : '-';

  return `${sign}${pctMagnitude.toFixed(1)}%`;
}

export function getTimeAxisLabels(timeframe: AutoCloseTimeframe): readonly [string, string, string] {
  switch (timeframe) {
    case 'LIVE':
      return ['-20m', '-10m', 'Now'];
    case '1D':
      return ['06:00', '12:00', '18:00'];
    case '1W':
      return ['5d ago', '3d ago', 'Today'];
    case '1M':
      return ['3w ago', '2w ago', 'Today'];
  }
}
