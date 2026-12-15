import { describe, expect, it } from 'bun:test';

import {
  computeAutoClosePnl,
  computePriceDomain,
  formatAutoClosePrice,
  formatSignedPercent,
  pctToTargetPrice,
  priceToY,
  targetPriceToPct,
  yToPrice,
} from '../autoCloseMath';

describe('autoCloseMath', () => {
  it('converts between percent and target price accurately for long and short positions', () => {
    const entry = 132.31;

    // Long: TP moves up, SL moves down
    const longTp = pctToTargetPrice(entry, 4.94, 'long', 'tp');
    const longSl = pctToTargetPrice(entry, 1.0, 'long', 'sl');

    expect(longTp).toBeCloseTo(138.846, 2);
    expect(longSl).toBeCloseTo(130.987, 2);
    expect(targetPriceToPct(entry, longTp, 'long', 'tp')).toBeCloseTo(4.94, 2);
    expect(targetPriceToPct(entry, longSl, 'long', 'sl')).toBeCloseTo(1.0, 2);

    // Short: TP moves down, SL moves up
    const shortTp = pctToTargetPrice(entry, 5.0, 'short', 'tp');
    const shortSl = pctToTargetPrice(entry, 2.0, 'short', 'sl');

    expect(shortTp).toBeCloseTo(entry * 0.95, 4);
    expect(shortSl).toBeCloseTo(entry * 1.02, 4);
    expect(targetPriceToPct(entry, shortTp, 'short', 'tp')).toBeCloseTo(5.0, 2);
    expect(targetPriceToPct(entry, shortSl, 'short', 'sl')).toBeCloseTo(2.0, 2);
  });

  it('round-trips price <-> chart Y coordinate cleanly within the padded domain', () => {
    const domain = computePriceDomain({
      prices: [131.5, 134.0, 133.2, 132.31],
      candles: [],
      entryPrice: 132.31,
      tpPrice: 138.85,
      slPrice: 130.99,
    });

    expect(domain.min).toBeLessThan(130.99);
    expect(domain.max).toBeGreaterThan(138.85);

    const y = priceToY(138.85, domain, 180, 30);
    const back = yToPrice(y, domain, 180, 30);

    expect(back).toBeCloseTo(138.85, 4);
  });

  it('computes potential profit and loss safely and handles null/zero inputs', () => {
    const profit = computeAutoClosePnl({
      notionalUsd: 272.25,
      entryPrice: 132.31,
      targetPrice: 138.85,
      side: 'long',
      kind: 'tp',
    });

    const loss = computeAutoClosePnl({
      notionalUsd: 272.25,
      entryPrice: 132.31,
      targetPrice: 130.99,
      side: 'long',
      kind: 'sl',
    });

    expect(profit).toBeCloseTo(13.45, 1);
    expect(loss).toBeCloseTo(2.71, 1);

    expect(
      computeAutoClosePnl({
        notionalUsd: 500,
        entryPrice: 100,
        targetPrice: null,
        side: 'long',
        kind: 'tp',
      }),
    ).toBe(0);
  });

  it('formats prices and signed percentages cleanly', () => {
    expect(formatAutoClosePrice(138.85)).toBe('$138.85');
    expect(formatAutoClosePrice(44593.5)).toBe('$44,593.50');
    expect(formatAutoClosePrice(0.0425)).toBe('$0.0425');
    expect(formatAutoClosePrice(Number.NaN)).toBe('$0.00');

    expect(formatSignedPercent(4.9, 'tp')).toBe('+4.9%');
    expect(formatSignedPercent(1.0, 'sl')).toBe('-1.0%');
    expect(formatSignedPercent(null, 'tp')).toBe('Not set');
  });
});
