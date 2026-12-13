import { describe, expect, it } from 'bun:test';

import {
  formatMarketCap,
  formatPercentChange,
  formatPriceUsd,
} from '../formatters';

describe('Discover formatters', () => {
  describe('formatMarketCap', () => {
    it('formats thousands as K', () => {
      expect(formatMarketCap(580000)).toBe('$580K');
      expect(formatMarketCap(1500)).toBe('$1.5K');
    });

    it('formats millions as M', () => {
      expect(formatMarketCap(12000000)).toBe('$12M');
      expect(formatMarketCap(1500000)).toBe('$1.5M');
    });

    it('formats billions as B', () => {
      expect(formatMarketCap(35000000000)).toBe('$35B');
      expect(formatMarketCap(2500000000)).toBe('$2.5B');
    });

    it('formats small numbers under 1000', () => {
      expect(formatMarketCap(950)).toBe('$950');
    });
  });

  describe('formatPercentChange', () => {
    it('adds plus sign to positive percentages', () => {
      expect(formatPercentChange(23.06)).toBe('+23.06%');
      expect(formatPercentChange(0.5)).toBe('+0.5%');
    });

    it('preserves minus sign for negative percentages', () => {
      expect(formatPercentChange(-0.2)).toBe('-0.2%');
      expect(formatPercentChange(-15.42)).toBe('-15.42%');
    });

    it('formats zero correctly', () => {
      expect(formatPercentChange(0)).toBe('0.00%');
    });
  });

  describe('formatPriceUsd', () => {
    it('formats zero correctly', () => {
      expect(formatPriceUsd(0)).toBe('$0.00');
    });

    it('formats sub-dollar tokens (like in Figma $0.045)', () => {
      expect(formatPriceUsd(0.045)).toBe('$0.045');
    });

    it('formats micro-cap meme prices without truncating significant digits', () => {
      expect(formatPriceUsd(0.00000209)).toBe('$0.00000209');
    });

    it('formats standard dollar prices with 2 decimals', () => {
      expect(formatPriceUsd(152.4)).toBe('$152.40');
      expect(formatPriceUsd(1.25)).toBe('$1.25');
    });

    it('formats large values with thousand separators', () => {
      expect(formatPriceUsd(65432.1)).toBe('$65,432.10');
    });
  });
});
