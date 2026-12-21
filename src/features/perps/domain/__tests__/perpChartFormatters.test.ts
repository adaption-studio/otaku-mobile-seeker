import { describe, expect, test } from 'bun:test';

import {
  barIndexToX,
  buildPriceAxisTicks,
  buildTimeAxisTicks,
  clampChartViewport,
  computePerpChartDomain,
  computePinchZoomViewport,
  computeRangeMeasurement,
  formatCandleCloseCountdown,
  formatOrderbookQuantity,
  formatPerpAxisPrice,
  formatPerpCrosshairTimestamp,
  formatPerpTimestampTick,
  resolveOptimalTickCount,
  xToBarIndex,
} from '../perpChartFormatters';

describe('perpChartFormatters (MT5 Perp Pro Chart)', () => {
  test('computes tight padded price domain for visible window and supports Y-axis zoom', () => {
    const candles = [
      { open: 44_000, high: 44_100, low: 43_900, close: 44_050 },
      { open: 46_200, high: 46_500, low: 46_100, close: 46_300 },
      { open: 46_300, high: 46_600, low: 46_250, close: 46_550 },
    ];

    const visibleDomain = computePerpChartDomain({
      candles,
      prices: [],
      livePrice: 46_580,
      startIndex: 1,
      endIndex: 2,
      includeLivePrice: true,
      liveBid: 46_578,
      liveAsk: 46_582,
    });

    expect(visibleDomain.min).toBeGreaterThan(45_000);
    expect(visibleDomain.max).toBeGreaterThan(46_600);

    const stretched = computePerpChartDomain({
      candles,
      prices: [],
      livePrice: 46_580,
      startIndex: 1,
      endIndex: 2,
      yZoomScale: 2,
    });

    expect(stretched.max - stretched.min).toBeGreaterThan(
      (visibleDomain.max - visibleDomain.min) * 1.8,
    );

    const tickCount = resolveOptimalTickCount(460);

    expect(tickCount).toBeGreaterThanOrEqual(12);

    const ticks = buildPriceAxisTicks(visibleDomain, tickCount);

    expect(ticks.length).toBe(tickCount);
    expect(ticks[0]).toBeCloseTo(visibleDomain.max, 4);
    expect(ticks[ticks.length - 1]).toBeCloseTo(visibleDomain.min, 4);
  });

  test('preserves focal bar position under 2-finger pinch zoom and pans into history', () => {
    const baseVp = clampChartViewport({
      totalBars: 240,
      visibleCount: 48,
      rightOffsetBars: 6,
    });

    expect(baseVp.isAtLiveEdge).toBe(true);

    const focalRatio = 0.65;
    const focalXBefore = barIndexToX(215, baseVp, 300, 4);
    const barUnderFocalBefore = xToBarIndex(focalXBefore, baseVp, 300, 4, 240);

    const zoomedIn = computePinchZoomViewport({
      totalBars: 240,
      baseVisibleCount: baseVp.visibleCount,
      baseRightOffsetBars: baseVp.rightOffsetBars,
      pinchScale: 2,
      focalRatioX: (focalXBefore - 4) / 300,
    });

    expect(zoomedIn.visibleCount).toBe(24);
    const barUnderFocalAfter = xToBarIndex(focalXBefore, zoomedIn, 300, 4, 240);

    expect(Math.abs(barUnderFocalAfter - barUnderFocalBefore)).toBeLessThanOrEqual(1);
    expect(focalRatio).toBeGreaterThan(0);

    const pannedHistory = clampChartViewport({
      totalBars: 240,
      visibleCount: 48,
      rightOffsetBars: -90,
    });

    expect(pannedHistory.isAtLiveEdge).toBe(false);
    expect(pannedHistory.endIndex).toBeLessThan(200);
  });

  test('formats MT5 axis prices across BTC, equities, 5-pip FX pairs, and PUMP micro-caps', () => {
    expect(formatPerpAxisPrice(45_334.0, 400)).toBe('45,334.0');
    expect(formatPerpAxisPrice(138.23, 3.5)).toBe('138.23');
    expect(formatPerpAxisPrice(1.06884, 0.0022)).toBe('1.06884');
    expect(formatPerpAxisPrice(0.0027503, 0.0004)).toBe('0.002750');
  });

  test('formats MT5 timestamps, candle countdowns, range measurements, and quant quantities', () => {
    expect(formatCandleCloseCountdown(1_797_810_042_000, '5m')).toBe('04:18');
    expect(formatCandleCloseCountdown(1_800_000, '1h')).toBe('00:30:00');

    const baseTs = Date.UTC(2026, 11, 21, 1, 30, 0);
    const timestamps = Array.from({ length: 60 }, (_, i) => baseTs + i * 300_000);

    const ticks = buildTimeAxisTicks({
      timestamps,
      pointCount: 60,
      plotWidth: 320,
      leftInset: 4,
      timeframe: '5m',
    });

    expect(ticks.length).toBe(4);
    expect(formatPerpTimestampTick(baseTs, '5m')).toContain('Dec');
    expect(formatPerpCrosshairTimestamp(baseTs)).toContain("'26");

    const range = computeRangeMeasurement({
      startPrice: 135.88,
      endPrice: 135.4,
      startBarIndex: 10,
      endBarIndex: 57,
      timeframe: '5m',
    });

    expect(range.isPositive).toBe(false);
    expect(range.barCount).toBe(47);
    expect(range.durationLabel).toBe('3h 55m');
    expect(range.percentDelta).toBeCloseTo(-0.353, 2);

    expect(formatOrderbookQuantity(0.00216)).toBe('0.00216');
    expect(formatOrderbookQuantity(12.98172)).toBe('12.9817');
    expect(formatOrderbookQuantity(107.08419)).toBe('107.08');
    expect(formatOrderbookQuantity(25_400)).toBe('25.40K');
  });
});
