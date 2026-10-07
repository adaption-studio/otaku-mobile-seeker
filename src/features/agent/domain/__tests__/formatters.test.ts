import { describe, expect, it } from 'bun:test';

import {
  format24hChangeAmount,
  formatAgentBalance,
  formatPercentChange,
  formatUptime,
} from '../formatters';

describe('Agent domain formatters', () => {
  describe('formatAgentBalance', () => {
    it('formats basic amounts with 2 decimal places', () => {
      expect(formatAgentBalance(20.3)).toBe('$20.30');
      expect(formatAgentBalance(0)).toBe('$0.00');
    });

    it('formats four-digit and five-digit amounts with commas', () => {
      expect(formatAgentBalance(1450.2)).toBe('$1,450.20');
      expect(formatAgentBalance(12560.21)).toBe('$12,560.21');
    });

    it('formats 100k+ balances properly without overflow', () => {
      expect(formatAgentBalance(100000)).toBe('$100,000.00');
      expect(formatAgentBalance(250000.5)).toBe('$250,000.50');
    });
  });

  describe('format24hChangeAmount', () => {
    it('formats positive gains with plus sign', () => {
      expect(format24hChangeAmount(5.3)).toBe('+$5.30');
    });

    it('formats negative losses with minus sign', () => {
      expect(format24hChangeAmount(-10.01)).toBe('-$10.01');
    });

    it('returns hyphen when agent is stopped and change is zero', () => {
      expect(format24hChangeAmount(0, 'stopped')).toBe('-');
    });
  });

  describe('formatPercentChange', () => {
    it('adds plus sign to positive percentages', () => {
      expect(formatPercentChange(2.06)).toBe('+2.06%');
    });

    it('preserves minus sign for negative percentages', () => {
      expect(formatPercentChange(-4.06)).toBe('-4.06%');
    });

    it('returns hyphen when agent is stopped and percent is zero', () => {
      expect(formatPercentChange(0, 'stopped')).toBe('-');
    });
  });

  describe('formatUptime', () => {
    it('formats day values correctly', () => {
      expect(formatUptime(11)).toBe('11d');
      expect(formatUptime(0)).toBe('0d');
    });
  });
});
