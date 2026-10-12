import { describe, expect, it } from 'bun:test';
import { formatReceiveAddress } from '../receiveHelpers';

describe('receiveHelpers', () => {
  it('formats full solana base58 address matching figma format', () => {
    // 44-char base58 address
    const fullAddress = 'Jut4f5TvhzbD9kxm38fk2349sdlkfj948dfk2Hj4';
    expect(formatReceiveAddress(fullAddress)).toBe('Jut4f5TvhzbD...Hj4');
  });

  it('formats standard solana address correctly', () => {
    const solanaAddress = 'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk';
    expect(formatReceiveAddress(solanaAddress)).toBe('HAgk14JpMQLg...pqk');
  });

  it('handles short or empty address gracefully', () => {
    expect(formatReceiveAddress('')).toBe('');
    expect(formatReceiveAddress('short')).toBe('short');
  });
});
