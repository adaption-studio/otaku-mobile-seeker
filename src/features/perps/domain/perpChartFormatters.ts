import type { CandleData } from '@/features/token-details/domain/tokenTypes';
import type { PriceDomain } from './autoCloseMath';
import type { PerpTimeframe } from './perpTypes';

export interface PerpTimeAxisTick {
  readonly index: number;
  readonly x: number;
  readonly label: string;
}

export interface PerpChartViewport {
  readonly visibleCount: number;
  readonly rightOffsetBars: number;
  readonly leftEdgeBar: number;
  readonly rightEdgeBar: number;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly isAtLiveEdge: boolean;
}

export interface PerpRangeMeasurement {
  readonly priceDelta: number;
  readonly percentDelta: number;
  readonly barCount: number;
  readonly durationLabel: string;
  readonly isPositive: boolean;
}

export const MIN_VISIBLE_BARS = 16;

export const MAX_VISIBLE_BARS = 160;

export const DEFAULT_VISIBLE_BARS = 48;

export const DEFAULT_FUTURE_MARGIN_BARS = 6;

const CHART_MIN_SPAN_RATIO = 0.0012;

const CHART_PADDING_RATIO = 0.07;

const MONTH_SHORT: readonly string[] = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAY_SHORT: readonly string[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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

export function clampVisibleBarCount(rawCount: number, totalBars?: number): number {
  const upperCap =
    totalBars !== undefined && totalBars > MIN_VISIBLE_BARS
      ? Math.min(MAX_VISIBLE_BARS, Math.max(MIN_VISIBLE_BARS, totalBars + 12))
      : MAX_VISIBLE_BARS;

  if (!Number.isFinite(rawCount)) {
    return Math.min(DEFAULT_VISIBLE_BARS, upperCap);
  }

  return Math.min(upperCap, Math.max(MIN_VISIBLE_BARS, rawCount));
}

export function clampChartViewport(params: {
  readonly totalBars: number;
  readonly visibleCount: number;
  readonly rightOffsetBars: number;
}): PerpChartViewport {
  const safeTotal = Math.max(0, Math.trunc(params.totalBars));
  const visibleCount = clampVisibleBarCount(params.visibleCount, safeTotal);

  if (safeTotal === 0) {
    return {
      visibleCount,
      rightOffsetBars: DEFAULT_FUTURE_MARGIN_BARS,
      leftEdgeBar: 0,
      rightEdgeBar: visibleCount - 1,
      startIndex: 0,
      endIndex: 0,
      isAtLiveEdge: true,
    };
  }

  const maxFutureOffset = visibleCount * 0.42;
  const minHistoryOffset = -Math.max(0, safeTotal - Math.min(safeTotal, visibleCount * 0.35));

  const rightOffsetBars = Number.isFinite(params.rightOffsetBars)
    ? Math.min(maxFutureOffset, Math.max(minHistoryOffset, params.rightOffsetBars))
    : DEFAULT_FUTURE_MARGIN_BARS;

  const rightEdgeBar = safeTotal - 1 + rightOffsetBars;
  const leftEdgeBar = rightEdgeBar - visibleCount + 1;
  const startIndex = Math.max(0, Math.floor(leftEdgeBar) - 1);
  const endIndex = Math.min(safeTotal - 1, Math.ceil(rightEdgeBar) + 1);
  const isAtLiveEdge = rightOffsetBars >= -2.5;

  return {
    visibleCount,
    rightOffsetBars,
    leftEdgeBar,
    rightEdgeBar,
    startIndex,
    endIndex,
    isAtLiveEdge,
  };
}

export function computePinchZoomViewport(params: {
  readonly totalBars: number;
  readonly baseVisibleCount: number;
  readonly baseRightOffsetBars: number;
  readonly pinchScale: number;
  readonly focalRatioX: number;
}): PerpChartViewport {
  const safeScale =
    Number.isFinite(params.pinchScale) && params.pinchScale > 0.05 ? params.pinchScale : 1;

  const safeFocal = Math.min(1, Math.max(0, Number.isFinite(params.focalRatioX) ? params.focalRatioX : 0.7));

  const oldViewport = clampChartViewport({
    totalBars: params.totalBars,
    visibleCount: params.baseVisibleCount,
    rightOffsetBars: params.baseRightOffsetBars,
  });

  const nextVisibleCount = clampVisibleBarCount(
    oldViewport.visibleCount / safeScale,
    params.totalBars,
  );

  const focalBar = oldViewport.leftEdgeBar + safeFocal * oldViewport.visibleCount - 0.5;
  const nextLeftEdge = focalBar + 0.5 - safeFocal * nextVisibleCount;
  const nextRightEdge = nextLeftEdge + nextVisibleCount - 1;
  const nextRightOffsetBars = nextRightEdge - Math.max(0, params.totalBars - 1);

  return clampChartViewport({
    totalBars: params.totalBars,
    visibleCount: nextVisibleCount,
    rightOffsetBars: nextRightOffsetBars,
  });
}

export function barIndexToX(
  barIndex: number,
  viewport: PerpChartViewport,
  plotWidth: number,
  leftInset: number,
): number {
  if (plotWidth <= 0 || viewport.visibleCount <= 0) {
    return leftInset;
  }

  return leftInset + ((barIndex - viewport.leftEdgeBar + 0.5) / viewport.visibleCount) * plotWidth;
}

export function xToBarIndex(
  touchX: number,
  viewport: PerpChartViewport,
  plotWidth: number,
  leftInset: number,
  totalBars: number,
): number {
  if (totalBars <= 1 || plotWidth <= 0) {
    return 0;
  }

  const ratio = (touchX - leftInset) / plotWidth;
  const rawBar = viewport.leftEdgeBar + ratio * viewport.visibleCount - 0.5;

  return Math.min(totalBars - 1, Math.max(0, Math.round(rawBar)));
}

export function computePerpChartDomain(params: {
  readonly candles: readonly CandleData[];
  readonly prices: readonly number[];
  readonly livePrice: number;
  readonly startIndex?: number;
  readonly endIndex?: number;
  readonly includeLivePrice?: boolean;
  readonly liveBid?: number | null;
  readonly liveAsk?: number | null;
  readonly yZoomScale?: number;
}): PriceDomain {
  let rawMin = Number.POSITIVE_INFINITY;
  let rawMax = Number.NEGATIVE_INFINITY;

  const start = params.startIndex ?? 0;

  const end =
    params.endIndex ??
    Math.max(0, (params.candles.length > 0 ? params.candles.length : params.prices.length) - 1);

  if (params.candles.length > 0) {
    const safeStart = Math.max(0, Math.min(params.candles.length - 1, start));
    const safeEnd = Math.max(safeStart, Math.min(params.candles.length - 1, end));

    for (let idx = safeStart; idx <= safeEnd; idx += 1) {
      const candle = params.candles[idx];

      if (candle === undefined) {
        continue;
      }

      if (Number.isFinite(candle.low) && candle.low > 0 && candle.low < rawMin) {
        rawMin = candle.low;
      }

      if (Number.isFinite(candle.high) && candle.high > 0 && candle.high > rawMax) {
        rawMax = candle.high;
      }
    }
  } else if (params.prices.length > 0) {
    const safeStart = Math.max(0, Math.min(params.prices.length - 1, start));
    const safeEnd = Math.max(safeStart, Math.min(params.prices.length - 1, end));

    for (let idx = safeStart; idx <= safeEnd; idx += 1) {
      const price = params.prices[idx];

      if (price !== undefined && Number.isFinite(price) && price > 0) {
        if (price < rawMin) {
          rawMin = price;
        }

        if (price > rawMax) {
          rawMax = price;
        }
      }
    }
  }

  const includeLive = params.includeLivePrice ?? true;

  if (includeLive && Number.isFinite(params.livePrice) && params.livePrice > 0) {
    rawMin = Math.min(rawMin, params.livePrice);
    rawMax = Math.max(rawMax, params.livePrice);
  }

  if (includeLive && params.liveBid !== undefined && params.liveBid !== null && params.liveBid > 0) {
    rawMin = Math.min(rawMin, params.liveBid);
    rawMax = Math.max(rawMax, params.liveBid);
  }

  if (includeLive && params.liveAsk !== undefined && params.liveAsk !== null && params.liveAsk > 0) {
    rawMin = Math.min(rawMin, params.liveAsk);
    rawMax = Math.max(rawMax, params.liveAsk);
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
  const baseSpan = Math.max(rawMax - rawMin, minSpan);
  const pad = baseSpan * CHART_PADDING_RATIO;

  const zoomMultiplier =
    params.yZoomScale !== undefined && Number.isFinite(params.yZoomScale)
      ? Math.min(4, Math.max(0.3, params.yZoomScale))
      : 1;

  const halfWindow = (baseSpan * 0.5 + pad) * zoomMultiplier;
  const min = Math.max(midpoint * 1e-4, midpoint - halfWindow);
  const max = Math.max(min + minSpan * 0.25, midpoint + halfWindow);

  return { min, max };
}

export function buildPriceAxisTicks(domain: PriceDomain, tickCount = 12): number[] {
  const safeCount = Math.max(2, Math.trunc(tickCount));
  const span = domain.max - domain.min;
  const ticks: number[] = [];

  for (let idx = 0; idx < safeCount; idx += 1) {
    const ratio = idx / (safeCount - 1);

    ticks.push(domain.max - ratio * span);
  }

  return ticks;
}

export function resolveOptimalTickCount(canvasHeight: number): number {
  if (!Number.isFinite(canvasHeight) || canvasHeight <= 180) {
    return 6;
  }

  return Math.min(16, Math.max(8, Math.round(canvasHeight / 34)));
}

export function formatPerpAxisPrice(price: number, domainSpan?: number): string {
  if (!Number.isFinite(price) || price <= 0) {
    return '0.00';
  }

  const stepHint =
    domainSpan !== undefined && Number.isFinite(domainSpan) && domainSpan > 0
      ? domainSpan / 12
      : price * 0.001;

  if (price >= 10_000) {
    const decimals = stepHint < 1 ? 2 : 1;

    return price.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  if (price >= 100) {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  if (price >= 10) {
    const decimals = stepHint < 0.02 ? 3 : 2;

    return price.toFixed(decimals);
  }

  if (price >= 0.5) {
    const decimals = stepHint < 0.0005 ? 5 : 4;

    return price.toFixed(decimals);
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
  const day = padTwo(date.getDate());
  const monthName = MONTH_SHORT[date.getMonth()] ?? 'Jan';
  const hours = padTwo(date.getHours());
  const minutes = padTwo(date.getMinutes());

  if (timeframe === '1d') {
    return `${day} ${monthName}`;
  }

  return `${day} ${monthName} ${hours}:${minutes}`;
}

export function formatPerpCrosshairTimestamp(epochMs: number): string {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return '--';
  }

  const date = new Date(epochMs);
  const weekday = WEEKDAY_SHORT[date.getDay()] ?? '';
  const day = padTwo(date.getDate());
  const monthName = MONTH_SHORT[date.getMonth()] ?? 'Jan';
  const shortYear = String(date.getFullYear()).slice(-2);
  const hours = padTwo(date.getHours());
  const minutes = padTwo(date.getMinutes());

  return `${weekday} ${day} ${monthName} '${shortYear} ${hours}:${minutes}`;
}

export function buildTimeAxisTicks(params: {
  readonly timestamps: readonly number[];
  readonly pointCount: number;
  readonly plotWidth: number;
  readonly leftInset: number;
  readonly timeframe: PerpTimeframe;
  readonly viewport?: PerpChartViewport;
  readonly nowMs?: number;
}): PerpTimeAxisTick[] {
  const { timestamps, pointCount, plotWidth, leftInset, timeframe } = params;

  if (pointCount < 2 || plotWidth <= 0) {
    return [];
  }

  const stepMs = getTimeframeDurationMs(timeframe);
  const anchorNow = params.nowMs ?? Date.now();

  const vp =
    params.viewport ??
    clampChartViewport({
      totalBars: pointCount,
      visibleCount: pointCount,
      rightOffsetBars: 0,
    });

  const tickCount = plotWidth >= 320 ? 4 : 3;
  const ticks: PerpTimeAxisTick[] = [];

  for (let i = 0; i < tickCount; i += 1) {
    const ratio = (i + 0.35) / tickCount;
    const x = leftInset + ratio * plotWidth;
    const continuousBar = vp.leftEdgeBar + ratio * vp.visibleCount - 0.5;
    const roundedBar = Math.round(continuousBar);
    const clampedIdx = Math.min(pointCount - 1, Math.max(0, roundedBar));
    const clampedTs = timestamps[clampedIdx];

    const baseTs =
      clampedTs !== undefined && Number.isFinite(clampedTs) && clampedTs > 0
        ? clampedTs
        : anchorNow - (pointCount - 1 - clampedIdx) * stepMs;

    const barDeltaFromClamped = roundedBar - clampedIdx;
    const resolvedTs = baseTs + barDeltaFromClamped * stepMs;

    ticks.push({
      index: roundedBar,
      x,
      label: formatPerpTimestampTick(resolvedTs, timeframe),
    });
  }

  return ticks;
}

export function computeRangeMeasurement(params: {
  readonly startPrice: number;
  readonly endPrice: number;
  readonly startBarIndex: number;
  readonly endBarIndex: number;
  readonly timeframe: PerpTimeframe;
}): PerpRangeMeasurement {
  const priceDelta = params.endPrice - params.startPrice;

  const percentDelta =
    params.startPrice > 0 ? (priceDelta / params.startPrice) * 100 : 0;

  const barCount = Math.abs(params.endBarIndex - params.startBarIndex);
  const totalMinutes = Math.round((barCount * getTimeframeDurationMs(params.timeframe)) / 60_000);
  const days = Math.floor(totalMinutes / 1_440);
  const hours = Math.floor((totalMinutes % 1_440) / 60);
  const minutes = totalMinutes % 60;

  let durationLabel = `${minutes}m`;

  if (days > 0) {
    durationLabel = hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  } else if (hours > 0) {
    durationLabel = minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }

  return {
    priceDelta,
    percentDelta,
    barCount,
    durationLabel,
    isPositive: priceDelta >= 0,
  };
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
