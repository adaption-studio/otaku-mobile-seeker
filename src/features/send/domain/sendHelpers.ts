import type { SendAsset } from './sendTypes';

const BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Known SPL token mints (Solana mainnet) with their decimals. */
const KNOWN_SPL_MINTS = new Map<string, { mint: string; decimals: number }>([
  ['usdc', { mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', decimals: 6 }],
  ['usdt', { mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', decimals: 6 }],
  ['jup', { mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', decimals: 6 }],
  ['bonk', { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', decimals: 5 }],
]);

/** Maps a wallet token id/ticker to a Solana send asset, or null if unsupported. */
export function resolveSendAsset(tokenIdOrTicker: string): SendAsset | null {
  const key = tokenIdOrTicker.replace('$', '').toLowerCase();

  if (key === 'sol') {
    return { kind: 'sol' };
  }

  const spl = KNOWN_SPL_MINTS.get(key);

  return spl === undefined ? null : { kind: 'spl', mint: spl.mint, decimals: spl.decimals };
}

export function isValidSolanaAddress(address: string): boolean {
  const trimmed = address.trim();

  // Allow Solana domain names (e.g. .sol)
  if (trimmed.endsWith('.sol')) {
    return trimmed.length >= 5;
  }

  return BASE58_REGEX.test(trimmed);
}

export function formatShortAddress(address: string): string {
  const trimmed = address.trim();

  if (trimmed.length <= 10) {
    return trimmed;
  }

  return `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}`;
}
