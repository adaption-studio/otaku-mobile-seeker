import { describe, expect, it } from 'bun:test';

import {
  convertUsdToYieldTokenAmount,
  isYieldUsdInputSupported,
  resolveYieldTokenUsdPrice,
  sanitizeUsdDecimalInput,
} from '../yieldAmountConversion';

describe('yieldAmountConversion', () => {
  it('sanitizes USD decimal input to numeric with max 2 decimal places', () => {
    expect(sanitizeUsdDecimalInput('$120.456')).toBe('120.45');
    expect(sanitizeUsdDecimalInput('10..5.9')).toBe('10.59');
    expect(sanitizeUsdDecimalInput('abc')).toBe('');
  });

  it('converts USD to SOL using live SOL price', () => {
    expect(isYieldUsdInputSupported('SOL')).toBe(true);
    expect(resolveYieldTokenUsdPrice('SOL', 150)).toBe(150);

    const small = convertUsdToYieldTokenAmount('30', 150, 'SOL');
    expect(small?.displayAmount).toBe('0.2');
    expect(small?.submitAmount).toBe('0.2');

    const larger = convertUsdToYieldTokenAmount('250', 125, 'SOL');
    expect(larger?.displayAmount).toBe('2');
  });

  it('converts USD 1:1 for stablecoins and rejects empty or invalid inputs', () => {
    expect(resolveYieldTokenUsdPrice('USDC', null)).toBe(1);
    expect(convertUsdToYieldTokenAmount('100', 1, 'USDC')?.displayAmount).toBe('100');
    expect(convertUsdToYieldTokenAmount('', 150, 'SOL')).toBeNull();
    expect(convertUsdToYieldTokenAmount('0', 150, 'SOL')).toBeNull();
    expect(convertUsdToYieldTokenAmount('50', null, 'SOL')).toBeNull();
  });
});
