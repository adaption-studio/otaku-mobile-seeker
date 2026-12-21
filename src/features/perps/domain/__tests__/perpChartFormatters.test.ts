import { describe, expect, test } from 'bun:test';

import {
  buildPriceAxisTicks,
  buildTimeAxisTicks,
  computePerpChartDomain,
  formatCandleCloseCountdown,
  formatOrderbookQuantity,
  formatPerpAxisPrice,
  formatPerpTimestampTick,
} from '../perpChartFormatters';

describe('perpChartFormatters', () => {
  test('computes tight padded price domain around candles and live price', () => {
    const domain = computePerpChartDomain({
      candles: [
        { open: 46_200, high: 46_500, low: 46_100, close: 46_300 },
        { open: 46_300, high: 46_600, low: 46_250, close: 46_550 },
      ],
      prices: [],
      livePrice: 46_650,
    });

    expect(domain.min).toBeLessThan(46_100);
    expect(domain.max).toBeGreaterThan(46_650);

    const ticks = buildPriceAxisTicks(domain, 5);

    expect(ticks.length).toBe(5);
    expect(ticks[0]).toBeCloseTo(domain.max, 4);
    expect(ticks[4]).toBeCloseTo(domain.min, 4);
  });

  test('formats axis prices across BTC, equities, FX 4-decimal pairs, and micro-caps', () => {
    expect(formatPerpAxisPrice(46_323.5)).toBe('46,323.5');
    expect(formatPerpAxisPrice(339.7)).toBe('339.70');
    expect(formatPerpAxisPrice(59.36)).toBe('59.36');
    expect(formatPerpAxisPrice(1.08452)).toBe('1.0845');
    expect(formatPerpAxisPrice(0.023456)).toBe('0.02346');
    expect(formatPerpAxisPrice(0.0041234)).toBe('0.004123');
  });

  test('formats candle-close countdown accurately for sub-hour and multi-hour timeframes', () => {
    // 5m = 300,000ms; at +42s into bucket => 258s remaining = 04:18
    expect(formatCandleCloseCountdown(1_797_810_042_000, '5m')).toBe('04:18');

    // 1h = 3,600,000ms; at +1,800s (30m) into bucket => 00:30:00 remaining
    expect(formatCandleCloseCountdown(1_800_000, '1h')).toBe('00:30:00');
  });

  test('builds evenly distributed X-axis timestamp ticks and quant orderbook quantities', () => {
    const baseTs = Date.UTC(2026, 11, 20, 12, 0, 0);
    const timestamps = Array.from({ length: 25 }, (_, i) => baseTs + i * 900_000);

    const ticks = buildTimeAxisTicks({
      timestamps,
      pointCount: 25,
      plotWidth: 240,
      leftInset: 8,
      timeframe: '15m',
    });

    expect(ticks.length).toBe(4);
    expect(ticks[0]?.x).toBe(8);
    expect(ticks[3]?.x).toBe(248);
    expect(formatPerpTimestampTick(baseTs, '1d')).toMatch(/^\d{2}\/\d{2}$/u);

    expect(formatOrderbookQuantity(0.00216)).toBe('0.00216');
    expect(formatOrderbookQuantity(12.98172)).toBe('12.9817');
    expect(formatOrderbookQuantity(107.08419)).toBe('107.08');
    expect(formatOrderbookQuantity(25_400)).toBe('25.40K');
  });
});
