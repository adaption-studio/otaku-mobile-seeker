import { describe, expect, it } from 'bun:test';
import {
  baseUnitsToHumanAmount,
  calculateSwapOutput,
  computeQuickFillAmount,
  formatDollarAmount,
  formatSwapAmount,
  formatTokenBalanceDisplay,
  humanAmountToBaseUnits,
  isNativeSolAsset,
  sanitizeDecimalInput,
  SEND_SOL_FEE_RESERVE,
  SWAP_SOL_FEE_RESERVE,
} from '../swapHelpers';

describe('swapHelpers', () => {
  it('sanitizes decimal input to strict unsigned numbers only', () => {
    expect(sanitizeDecimalInput('dnfu')).toBe('');
    expect(sanitizeDecimalInput('')).toBe('');
    expect(sanitizeDecimalInput('12abc3.45xyz')).toBe('123.45');
    expect(sanitizeDecimalInput('$1,250.50 SOL')).toBe('1250.50');
    expect(sanitizeDecimalInput('.')).toBe('0.');
    expect(sanitizeDecimalInput('.5')).toBe('0.5');
    expect(sanitizeDecimalInput('0')).toBe('0');
    expect(sanitizeDecimalInput('00')).toBe('0');
    expect(sanitizeDecimalInput('05')).toBe('5');
    expect(sanitizeDecimalInput('00.05')).toBe('0.05');
    expect(sanitizeDecimalInput('12..34.56')).toBe('12.3456');
    expect(sanitizeDecimalInput('1.123456789', 6)).toBe('1.123456');
    expect(sanitizeDecimalInput('42.99', 0)).toBe('42');
    expect(sanitizeDecimalInput('.99', 0)).toBe('');
  });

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

  it('converts human token amounts into exact base-unit integer strings without float drift', () => {
    expect(humanAmountToBaseUnits('0.5', 9)).toBe('500000000');
    expect(humanAmountToBaseUnits('1', 6)).toBe('1000000');
    expect(humanAmountToBaseUnits('0.000001', 6)).toBe('1');
    expect(humanAmountToBaseUnits('0.1', 9)).toBe('100000000');
    expect(humanAmountToBaseUnits('1.15', 6)).toBe('1150000');
    expect(humanAmountToBaseUnits('0', 9)).toBeNull();
    expect(humanAmountToBaseUnits('0.00', 6)).toBeNull();
    expect(humanAmountToBaseUnits('', 9)).toBeNull();
  });

  it('converts Jupiter base-unit outAmount back into human decimal token counts', () => {
    expect(baseUnitsToHumanAmount('185400000', 6)).toBeCloseTo(185.4, 6);
    expect(baseUnitsToHumanAmount('1000000000', 9)).toBe(1);
    expect(baseUnitsToHumanAmount(50000000, 9)).toBe(0.05);
    expect(baseUnitsToHumanAmount('0', 6)).toBe(0);
    expect(baseUnitsToHumanAmount('invalid', 6)).toBe(0);
  });

  it('formats token balances and detects native SOL assets accurately', () => {
    expect(isNativeSolAsset({ id: 'sol', ticker: '$SOL' })).toBe(true);
    expect(
      isNativeSolAsset({
        id: 'wrapped',
        ticker: 'WSOL',
        mint: 'So11111111111111111111111111111111111111112',
      }),
    ).toBe(true);
    expect(
      isNativeSolAsset({
        id: 'usdc',
        ticker: '$USDC',
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      }),
    ).toBe(false);

    expect(formatTokenBalanceDisplay(0, '$SOL')).toBe('0 SOL');
    expect(formatTokenBalanceDisplay(0.0497017, '$SOL')).toBe('0.0497 SOL');
    expect(formatTokenBalanceDisplay(0.359561, '$USDC')).toBe('0.3596 USDC');
    expect(formatTokenBalanceDisplay(1250.5, '$USDC')).toBe('1,250.50 USDC');
  });

  it('computes 50% and MAX quick-fill amounts with native SOL fee reserves and zero upward rounding', () => {
    // Send SOL MAX reserves 0.001 SOL
    expect(
      computeQuickFillAmount({
        balance: 0.0497017,
        fraction: 1,
        decimals: 9,
        feeReserve: SEND_SOL_FEE_RESERVE,
      }),
    ).toBe('0.0487017');

    // Swap SOL MAX reserves 0.005 SOL for fees + ATA rent
    expect(
      computeQuickFillAmount({
        balance: 0.0497017,
        fraction: 1,
        decimals: 9,
        feeReserve: SWAP_SOL_FEE_RESERVE,
      }),
    ).toBe('0.0447017');

    // 50% of 0.359561 USDC (6 decimals) floors cleanly without exceeding balance
    expect(
      computeQuickFillAmount({
        balance: 0.359561,
        fraction: 0.5,
        decimals: 6,
      }),
    ).toBe('0.17978');

    // Full SPL MAX gives 100% of balance
    expect(
      computeQuickFillAmount({
        balance: 0.359561,
        fraction: 1,
        decimals: 6,
      }),
    ).toBe('0.359561');

    // Balance below SOL reserve returns '0'
    expect(
      computeQuickFillAmount({
        balance: 0.0005,
        fraction: 1,
        decimals: 9,
        feeReserve: SEND_SOL_FEE_RESERVE,
      }),
    ).toBe('0');
  });
});
