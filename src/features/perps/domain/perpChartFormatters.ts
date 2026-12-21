import type { CandleData } from '@/features/token-details/domain/tokenTypes';
import type { PriceDomain } from './autoCloseMath';
import type { PerpTimeframe } from './perpTypes';

export interface PerpTimeAxisTick {
  readonly index: number;
  readonly x: number;
  readonly label: string;
}

const CHART_MIN_SPAN_RATIO = 0.004;

const CHART_PADDING_RATIO = 0.08;

export function getTimeframeDurationMs(timeframe: PerpTimeframe): number {
  switch (timeframe) {
    case '1m':
      return 60_000;
    case '5m':
      return 300_000;
    case '15m':
      return 900_000;
    case '30m':
      return 1_800_000;
    case '1h':
      return 3_600_000;
    case '4h':
      return 14_400_000;
    case '1d':
      return 86_400_000;
  }
}

export function computePerpChartDomain(params: {
  readonly candles: readonly CandleData[];
  readonly prices: readonly number[];
  readonly livePrice: number;
}): PriceDomain {
  let rawMin = Number.POSITIVE_INFINITY;
  let rawMax = Number.NEGATIVE_INFINITY;

  for (const candle of params.candles) {
    if (Number.isFinite(candle.low) && candle.low > 0 && candle.low < rawMin) {
      rawMin = candle.low;
    }

    if (Number.isFinite(candle.high) && candle.high > 0 && candle.high > rawMax) {
      rawMax = candle.high;
    }
  }

  if (!Number.isFinite(rawMin) || !Number.isFinite(rawMax)) {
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
  }

  if (Number.isFinite(params.livePrice) && params.livePrice > 0) {
    rawMin = Math.min(rawMin, params.livePrice);
    rawMax = Math.max(rawMax, params.livePrice);
  }

  if (!Number.isFinite(rawMin) || !Number.isFinite(rawMax) || rawMax <= 0) {
    const anchor =
      Number.isFinite(params.livePrice) && params.livePrice > 0 ? params.livePrice : 100;

    return {
      min: anchor * 0.98,
      max: anchor * 1.02,
    };
  }

  const midpoint = (rawMin + rawMax) * 0.5;
  const minSpan = Math.max(midpoint * CHART_MIN_SPAN_RATIO, 1e-8);
  const effectiveSpan = Math.max(rawMax - rawMin, minSpan);
  const pad = effectiveSpan * CHART_PADDING_RATIO;
  const halfExtra = Math.max(0, (effectiveSpan - (rawMax - rawMin)) * 0.5);
  const min = Math.max(midpoint * 1e-4, rawMin - halfExtra - pad);
  const max = Math.max(min + minSpan, rawMax + halfExtra + pad);

  return { min, max };
}

export function buildPriceAxisTicks(domain: PriceDomain, tickCount = 5): number[] {
  const safeCount = Math.max(2, Math.trunc(tickCount));
  const span = domain.max - domain.min;
  const ticks: number[] = [];

  for (let idx = 0; idx < safeCount; idx += 1) {
    const ratio = idx / (safeCount - 1);

    ticks.push(domain.max - ratio * span);
  }

  return ticks;
}

export function formatPerpAxisPrice(price: number): string {
  if (!Number.isFinite(price) || price <= 0) {
    return '0.00';
  }

  if (price >= 10_000) {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }

  if (price >= 100) {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  if (price >= 10) {
    return price.toFixed(2);
  }

  if (price >= 0.5) {
    return price.toFixed(4);
  }

  if (price >= 0.01) {
    return price.toFixed(5);
  }

  return price.toFixed(6);
}

function padTwo(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

export function formatPerpTimestampTick(epochMs: number, timeframe: PerpTimeframe): string {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return '--:--';
  }

  const date = new Date(epochMs);
  const month = padTwo(date.getMonth() + 1);
  const day = padTwo(date.getDate());
  const hours = padTwo(date.getHours());
  const minutes = padTwo(date.getMinutes());

  if (timeframe === '1d') {
    return `${month}/${day}`;
  }

  if (timeframe === '4h' || timeframe === '1h') {
    return `${month}/${day} ${hours}:${minutes}`;
  }

  return `${hours}:${minutes}`;
}

export function formatPerpCrosshairTimestamp(epochMs: number): string {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return '--';
  }

  const date = new Date(epochMs);
  const month = padTwo(date.getMonth() + 1);
  const day = padTwo(date.getDate());
  const hours = padTwo(date.getHours());
  const minutes = padTwo(date.getMinutes());

  return `${month}/${day} ${hours}:${minutes}`;
}

export function buildTimeAxisTicks(params: {
  readonly timestamps: readonly number[];
  readonly pointCount: number;
  readonly plotWidth: number;
  readonly leftInset: number;
  readonly timeframe: PerpTimeframe;
  readonly nowMs?: number;
}): PerpTimeAxisTick[] {
  const { timestamps, pointCount, plotWidth, leftInset, timeframe } = params;

  if (pointCount < 2 || plotWidth <= 0) {
    return [];
  }

  const stepMs = getTimeframeDurationMs(timeframe);
  const anchorNow = params.nowMs ?? Date.now();
  const desiredTicks = timeframe === '1h' || timeframe === '4h' ? 3 : 4;
  const tickCount = Math.min(desiredTicks, pointCount);
  const ticks: PerpTimeAxisTick[] = [];

  for (let i = 0; i < tickCount; i += 1) {
    const ratio = tickCount === 1 ? 0 : i / (tickCount - 1);
    const index = Math.min(pointCount - 1, Math.max(0, Math.round(ratio * (pointCount - 1))));
    const rawTs = timestamps[index];
    const barsBack = pointCount - 1 - index;

    const resolvedTs =
      rawTs !== undefined && Number.isFinite(rawTs) && rawTs > 0
        ? rawTs
        : anchorNow - barsBack * stepMs;

    const x = leftInset + (index / (pointCount - 1)) * plotWidth;

    ticks.push({
      index,
      x,
      label: formatPerpTimestampTick(resolvedTs, timeframe),
    });
  }

  return ticks;
}

export function formatCandleCloseCountdown(nowMs: number, timeframe: PerpTimeframe): string {
  const durationMs = getTimeframeDurationMs(timeframe);
  const safeNow = Number.isFinite(nowMs) && nowMs > 0 ? Math.trunc(nowMs) : Date.now();
  const elapsedInBucket = safeNow % durationMs;
  const remainingSec = Math.max(0, Math.ceil((durationMs - elapsedInBucket) / 1_000));
  const hours = Math.floor(remainingSec / 3_600);
  const minutes = Math.floor((remainingSec % 3_600) / 60);
  const seconds = remainingSec % 60;

  if (durationMs >= 3_600_000) {
    return `${padTwo(hours)}:${padTwo(minutes)}:${padTwo(seconds)}`;
  }

  return `${padTwo(minutes)}:${padTwo(seconds)}`;
}

export function formatOrderbookQuantity(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '0.00';
  }

  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`;
  }

  if (value >= 10_000) {
    return `${(value / 1_000).toFixed(2)}K`;
  }

  if (value >= 100) {
    return value.toFixed(2);
  }

  if (value >= 1) {
    return value.toFixed(4);
  }

  return value.toFixed(5);
}
