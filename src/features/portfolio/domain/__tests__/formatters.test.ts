import { describe, expect, it } from 'bun:test';

import {
  formatMarketCap,
  formatPercentChange,
  formatShortAddress,
  formatUsd,
} from '../formatters';

describe('formatUsd', () => {
  it('formats zero correctly', () => {
    expect(formatUsd(0)).toBe('$0.00');
  });

  it('formats standard balances with two decimal places', () => {
    expect(formatUsd(270.3)).toBe('$270.30');
    expect(formatUsd(12.5)).toBe('$12.50');
  });

  it('formats large values with thousand separators', () => {
    expect(formatUsd(10000000)).toBe('$10,000,000.00');
  });

  it('formats micro values with precise decimals', () => {
    expect(formatUsd(0.045)).toBe('$0.045');
    expect(formatUsd(0.005)).toBe('$0.0050');
  });
});

describe('formatMarketCap', () => {
  it('formats thousands as K', () => {
    expect(formatMarketCap(580000)).toBe('$580K');
  });

  it('formats millions as M', () => {
    expect(formatMarketCap(4200000)).toBe('$4.2M');
    expect(formatMarketCap(12000000)).toBe('$12M');
  });

  it('formats billions as B', () => {
    expect(formatMarketCap(35000000000)).toBe('$35B');
    expect(formatMarketCap(98400000000)).toBe('$98B');
  });
});

describe('formatPercentChange', () => {
  it('adds plus sign for positive numbers', () => {
    expect(formatPercentChange(23.06)).toBe('+23.06%');
    expect(formatPercentChange(2.06)).toBe('+2.06%');
  });

  it('preserves minus sign for negative numbers', () => {
    expect(formatPercentChange(-0.2)).toBe('-0.20%');
  });

  it('handles zero cleanly', () => {
    expect(formatPercentChange(0)).toBe('0.00%');
  });
});

describe('formatShortAddress', () => {
  it('shortens Solana public keys', () => {
    expect(formatShortAddress('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk')).toBe('HAgk...Kpqk');
  });
});
