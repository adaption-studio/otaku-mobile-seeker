import { describe, expect, it } from 'bun:test';

import {
  clampTargetPriceForSide,
  computeAutoClosePnl,
  computePriceDomain,
  formatAutoClosePrice,
  formatSignedPercent,
  parseTargetDraftNumber,
  pctToTargetPrice,
  priceToY,
  sanitizeTargetDraftText,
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

  it('supports $90,000+ targets on BTC (~$45k-$47k entry) for both Long TP and Short SL without clamping at 95%', () => {
    const btcEntry = 45_742;
    const target90k = 90_000;

    // Short BTC SL at $90,000 (+96.76% above $45,742 — previously blocked by 95% cap!)
    const clampedShortSl = clampTargetPriceForSide(btcEntry, target90k, 'short', 'sl');
    expect(clampedShortSl).toBe(90_000);
    const shortSlPct = targetPriceToPct(btcEntry, clampedShortSl, 'short', 'sl');
    expect(shortSlPct).toBeCloseTo(96.7557, 3);
    expect(pctToTargetPrice(btcEntry, shortSlPct, 'short', 'sl')).toBeCloseTo(90_000, 2);

    // Long BTC TP at $90,000
    const clampedLongTp = clampTargetPriceForSide(btcEntry, target90k, 'long', 'tp');
    expect(clampedLongTp).toBe(90_000);
    expect(pctToTargetPrice(btcEntry, targetPriceToPct(btcEntry, 90_000, 'long', 'tp'), 'long', 'tp')).toBeCloseTo(
      90_000,
      2,
    );
  });

  it('parses raw dollar inputs and k/m shorthand cleanly (e.g. 90000 and 90k)', () => {
    expect(sanitizeTargetDraftText('90k', 'price')).toBe('90k');
    expect(sanitizeTargetDraftText('$90,000.00', 'price')).toBe('90000.00');
    expect(parseTargetDraftNumber('90k')).toBe(90_000);
    expect(parseTargetDraftNumber('90.5K')).toBe(90_500);
    expect(parseTargetDraftNumber('90000')).toBe(90_000);
    expect(parseTargetDraftNumber('1.2m')).toBe(1_200_000);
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
