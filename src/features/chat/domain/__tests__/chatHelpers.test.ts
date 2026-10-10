import { describe, expect, it } from 'bun:test';
import { formatDuration, formatPercentChange, formatPrice } from '../chatHelpers';

describe('chatHelpers', () => {
  it('formats prices correctly', () => {
    expect(formatPrice(0.045)).toBe('$0.0450');
    expect(formatPrice(125.5)).toBe('$125.50');
    expect(formatPrice(undefined)).toBe('$0.00');
  });

  it('formats percent change correctly', () => {
    const pos = formatPercentChange(23.06);
    expect(pos.text).toBe('+23.06%');
    expect(pos.isPositive).toBe(true);

    const neg = formatPercentChange(-5.4);
    expect(neg.text).toBe('-5.40%');
    expect(neg.isPositive).toBe(false);
  });

  it('formats duration in seconds and minutes', () => {
    expect(formatDuration(24)).toBe('24s');
    expect(formatDuration(65)).toBe('1m 5s');
  });
});
