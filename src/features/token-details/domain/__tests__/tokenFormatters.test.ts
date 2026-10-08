import { describe, expect, it } from 'bun:test';

import {
  formatChangeAmount,
  formatChangePercent,
  formatFullChange,
  formatPrice,
} from '../tokenFormatters';

describe('Token formatters', () => {
  describe('formatPrice', () => {
    it('formats zero dollars', () => {
      expect(formatPrice(0)).toBe('$0.00');
    });

    it('formats standard dollar amounts with 2 decimals and commas', () => {
      expect(formatPrice(270.3)).toBe('$270.30');
      expect(formatPrice(1234.56)).toBe('$1,234.56');
    });

    it('formats sub-dollar tokens', () => {
      expect(formatPrice(0.045)).toBe('$0.045');
      expect(formatPrice(0.00123)).toBe('$0.00123');
    });
  });

  describe('formatChangePercent', () => {
    it('formats positive percentage with plus sign', () => {
      expect(formatChangePercent(12.06)).toBe('+12.06%');
      expect(formatChangePercent(0)).toBe('+0.00%');
    });

    it('formats negative percentage with minus sign', () => {
      expect(formatChangePercent(-5.4)).toBe('-5.40%');
    });
  });

  describe('formatChangeAmount', () => {
    it('formats change amount in parenthesis', () => {
      expect(formatChangeAmount(28.09)).toBe('($28.09)');
      expect(formatChangeAmount(-28.09)).toBe('($28.09)');
    });
  });

  describe('formatFullChange', () => {
    it('formats combined percent and dollar change string', () => {
      expect(formatFullChange(12.06, 28.09)).toBe('+12.06%   ($28.09)');
      expect(formatFullChange(-3.5, -1.2)).toBe('-3.50%   ($1.20)');
    });
  });
});
