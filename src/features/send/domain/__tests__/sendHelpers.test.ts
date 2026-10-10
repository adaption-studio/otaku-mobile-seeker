import { describe, expect, it } from 'bun:test';
import { formatShortAddress, isValidSolanaAddress } from '../sendHelpers';

describe('sendHelpers', () => {
  it('validates solana base58 addresses', () => {
    expect(
      isValidSolanaAddress('7xKXtg2CW87d9aLk4fNm45Xp9Zg8hR3t4b9qSeeker'),
    ).toBe(true);
    expect(isValidSolanaAddress('invalid address')).toBe(false);
    expect(isValidSolanaAddress('')).toBe(false);
  });

  it('validates .sol domains', () => {
    expect(isValidSolanaAddress('vitalik.sol')).toBe(true);
    expect(isValidSolanaAddress('a.sol')).toBe(true);
    expect(isValidSolanaAddress('.sol')).toBe(false);
  });

  it('shortens addresses for display', () => {
    expect(
      formatShortAddress('7xKXtg2CW87d9aLk4fNm45Xp9Zg8hR3t4b9qSeeker'),
    ).toBe('7xKX...eker');
    expect(formatShortAddress('short')).toBe('short');
  });
});
