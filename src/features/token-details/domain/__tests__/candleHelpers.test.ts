import { describe, expect, it } from 'bun:test';

import { FIGMA_DEFAULT_CANDLES, generateCandles } from '../candleHelpers';

describe('Candle helpers', () => {
  describe('FIGMA_DEFAULT_CANDLES', () => {
    it('contains candles that match Figma wave structure', () => {
      expect(FIGMA_DEFAULT_CANDLES.length).toBeGreaterThan(30);

      const lastCandle = FIGMA_DEFAULT_CANDLES[FIGMA_DEFAULT_CANDLES.length - 1];

      expect(lastCandle.close).toBe(270.3);
      expect(lastCandle.close).toBeGreaterThan(lastCandle.open);
    });

    it('all candles have valid bounds where low <= min(open, close) and high >= max(open, close)', () => {
      for (const candle of FIGMA_DEFAULT_CANDLES) {
        expect(candle.high).toBeGreaterThanOrEqual(Math.max(candle.open, candle.close));
        expect(candle.low).toBeLessThanOrEqual(Math.min(candle.open, candle.close));
      }
    });
  });

  describe('generateCandles', () => {
    it('returns default candles when history is empty or too short', () => {
      expect(generateCandles([])).toEqual(FIGMA_DEFAULT_CANDLES);
      expect(generateCandles([100])).toEqual(FIGMA_DEFAULT_CANDLES);
    });

    it('generates candles with bounded count for price series', () => {
      const history = [100, 105, 102, 108, 115, 120];
      const candles = generateCandles(history, 20);

      expect(candles.length).toBe(20);
      expect(candles[candles.length - 1].close).toBe(120);

      for (const c of candles) {
        expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
        expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
      }
    });
  });
});
