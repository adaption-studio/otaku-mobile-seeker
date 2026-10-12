import { describe, expect, it } from 'bun:test';
import { formatShortAddress, isValidSolanaAddress, resolveSendAsset } from '../sendHelpers';

describe('sendHelpers', () => {
  it('resolves SOL and known SPL tokens to send assets', () => {
    expect(resolveSendAsset('sol')).toEqual({ kind: 'sol' });
    expect(resolveSendAsset('$USDC')).toEqual({
      kind: 'spl',
      mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      decimals: 6,
    });
    expect(resolveSendAsset('unknown-token')).toBeNull();
  });

  it('validates solana base58 addresses', () => {
    expect(
      isValidSolanaAddress('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk'),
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
      formatShortAddress('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk'),
    ).toBe('HAgk...Kpqk');
    expect(formatShortAddress('short')).toBe('short');
  });
});
