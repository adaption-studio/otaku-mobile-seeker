import { describe, expect, it } from 'bun:test';
import { formatReceiveAddress } from '../receiveHelpers';

describe('receiveHelpers', () => {
  it('formats full solana base58 address matching figma format', () => {
    // 44-char base58 address
    const fullAddress = 'Jut4f5TvhzbD9kxm38fk2349sdlkfj948dfk2Hj4';
    expect(formatReceiveAddress(fullAddress)).toBe('Jut4f5TvhzbD...Hj4');
  });

  it('formats seeker address correctly', () => {
    const seekerAddress = '7xKXtg2CW87d9aLk4fNm45Xp9Zg8hR3t4b9qSeeker';
    expect(formatReceiveAddress(seekerAddress)).toBe('7xKXtg2CW87d...ker');
  });

  it('handles short or empty address gracefully', () => {
    expect(formatReceiveAddress('')).toBe('');
    expect(formatReceiveAddress('short')).toBe('short');
  });
});
