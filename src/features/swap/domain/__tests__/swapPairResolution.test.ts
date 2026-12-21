import { describe, expect, it } from 'bun:test';

import {
  isValidSolanaMint,
  mintOf,
  resolveInitialSwapPair,
  safeHttpsIcon,
} from '../swapPairResolution';
import type { SwapToken } from '../swapTypes';

const SOL_MINT = 'So11111111111111111111111111111111111111112';

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const BONK_MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

const SANTA_MINT = '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr';

const GENERIC_ICON = { uri: 'https://cdn.otakufinance.trade/generic.png' };

const SOL_TOKEN: SwapToken = {
  id: 'sol',
  name: 'Solana',
  ticker: '$SOL',
  icon: { uri: 'https://cdn.otakufinance.trade/sol.png' },
  priceUsd: 175,
  balance: 1.5,
  mint: SOL_MINT,
  decimals: 9,
};

const USDC_TOKEN: SwapToken = {
  id: 'usdc',
  name: 'USD Coin',
  ticker: '$USDC',
  icon: { uri: 'https://cdn.otakufinance.trade/usdc.png' },
  priceUsd: 1,
  balance: 25,
  mint: USDC_MINT,
  decimals: 6,
};

const BONK_TOKEN: SwapToken = {
  id: 'bonk',
  name: 'Bonk',
  ticker: '$BONK',
  icon: GENERIC_ICON,
  priceUsd: 0.00002,
  balance: 0,
  mint: BONK_MINT,
  decimals: 5,
};

const BASE_DEPS = {
  tokens: [SOL_TOKEN, USDC_TOKEN, BONK_TOKEN],
  solFallback: SOL_TOKEN,
  usdcFallback: USDC_TOKEN,
  genericIcon: GENERIC_ICON,
};

describe('swapPairResolution', () => {
  it('preselects SOL as input and an unheld Discover token as output when tapping Trade', () => {
    const pair = resolveInitialSwapPair(
      {
        inputToken: 'SOL',
        outputMint: SANTA_MINT,
        outputSymbol: '$SANTA',
        outputName: 'Santa Claus',
        outputIconUrl: 'https://cdn.otakufinance.trade/santa.png',
        outputPriceUsd: '0.000084',
      },
      BASE_DEPS,
    );

    expect(mintOf(pair.defaultInput)).toBe(SOL_MINT);
    expect(pair.defaultInput.ticker).toBe('$SOL');
    expect(mintOf(pair.defaultOutput)).toBe(SANTA_MINT);
    expect(pair.defaultOutput.name).toBe('Santa Claus');
    expect(pair.defaultOutput.ticker).toBe('$SANTA');
    expect(pair.defaultOutput.priceUsd).toBe(0.000084);
    expect(pair.defaultOutput.icon).toEqual({ uri: 'https://cdn.otakufinance.trade/santa.png' });
  });

  it('preselects SOL as input and a known wallet token (e.g. BONK) as output with its real decimals', () => {
    const pair = resolveInitialSwapPair(
      {
        inputToken: 'SOL',
        outputMint: BONK_MINT,
        outputSymbol: 'BONK',
        outputName: 'Bonk',
      },
      BASE_DEPS,
    );

    expect(mintOf(pair.defaultInput)).toBe(SOL_MINT);
    expect(mintOf(pair.defaultOutput)).toBe(BONK_MINT);
    expect(pair.defaultOutput.decimals).toBe(5);
  });

  it('falls back cleanly to SOL -> USDC when tapping Trade on native SOL itself', () => {
    const pair = resolveInitialSwapPair(
      {
        inputToken: 'SOL',
        outputMint: SOL_MINT,
        outputSymbol: '$SOL',
      },
      BASE_DEPS,
    );

    expect(mintOf(pair.defaultInput)).toBe(SOL_MINT);
    expect(mintOf(pair.defaultOutput)).toBe(USDC_MINT);
  });

  it('enforces OWASP A05:2025 strict HTTPS icon validation and Base58 mint validation', () => {
    expect(safeHttpsIcon('http://insecure.example.com/icon.png')).toBeNull();
    expect(safeHttpsIcon('javascript:alert(1)')).toBeNull();
    expect(safeHttpsIcon('file:///etc/passwd')).toBeNull();
    expect(safeHttpsIcon('https://assets.coingecko.com/coins/images/4128/large/solana.png')).toEqual({
      uri: 'https://assets.coingecko.com/coins/images/4128/large/solana.png',
    });

    expect(isValidSolanaMint(SANTA_MINT)).toBe(true);
    expect(isValidSolanaMint('not-a-mint')).toBe(false);
    expect(isValidSolanaMint('../../api/v1/admin')).toBe(false);

    const malicious = resolveInitialSwapPair(
      {
        inputToken: 'SOL',
        outputMint: '../../etc/passwd',
        outputIconUrl: 'http://169.254.169.254/latest/meta-data/',
      },
      BASE_DEPS,
    );

    expect(mintOf(malicious.defaultInput)).toBe(SOL_MINT);
    expect(mintOf(malicious.defaultOutput)).toBe(USDC_MINT);
  });
});
