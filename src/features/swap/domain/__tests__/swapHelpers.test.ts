import { describe, expect, it } from 'bun:test';
import { calculateSwapOutput, formatDollarAmount, formatSwapAmount } from '../swapHelpers';

describe('swapHelpers', () => {
  it('calculates output amount after fees correctly', () => {
    // 100 tokens at $1 swapping to tokens at $2 with 0.1% fee
    const out = calculateSwapOutput(100, 1, 2, 0.001);
    expect(out).toBeCloseTo(49.95, 2);
  });

  it('returns 0 for negative or zero amounts', () => {
    expect(calculateSwapOutput(0, 100, 2)).toBe(0);
    expect(calculateSwapOutput(-5, 100, 2)).toBe(0);
  });

  it('formats swap amounts cleanly', () => {
    expect(formatSwapAmount(0)).toBe('0');
    expect(formatSwapAmount(1.2345)).toBe('1.23');
    expect(formatSwapAmount(0.005)).toBe('0.0050');
    expect(formatSwapAmount(1500)).toBe('1,500.00');
  });

  it('formats dollar amounts cleanly', () => {
    expect(formatDollarAmount(0)).toBe('$0.00');
    expect(formatDollarAmount(15.5)).toBe('$15.50');
    expect(formatDollarAmount(0.004)).toBe('$0.0040');
  });
});
