import type { ImageSourcePropType } from 'react-native';

/**
 * Known token metadata (Solana mainnet). Used to enrich real RPC balances with
 * name/ticker/icon. `priceUsd` is a static fallback only — real prices come from
 * the backend portfolio; balances always come from chain state.
 */
export interface TokenMetadata {
  id: string;
  name: string;
  ticker: string;
  icon: ImageSourcePropType;
  priceUsd: number;
  /** SPL mint address; null for native SOL. */
  mint: string | null;
  decimals: number;
}

const SOL_ICON = require('@/assets/swap-send-screen/sol_icon.png');

const USDC_ICON = require('@/assets/home-screen/token/usdc-token.png');

const JUP_ICON = require('@/assets/home-screen/token/jup-token.jpg');

const OTAKU_ICON = require('@/assets/home-screen/token/otaku-token.png');

/** Neutral placeholder for unknown SPL mints (never reuse a real token's icon). */
const GENERIC_ICON = require('@/assets/home-screen/token/random-token.png');

export const GENERIC_TOKEN_ICON = GENERIC_ICON;

/** Wrapped/underlying SOL mint used when talking to the swap backend. */
export const NATIVE_SOL_MINT = 'So11111111111111111111111111111111111111112';

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

export const USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';

export const JUP_MINT = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';

export const BONK_MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

/** Otaku AI token (from the legacy app `KNOWN_MINTS.OTAKU`). */
export const OTAKU_MINT = '3cKkMpw6HzabnUmnEnUXKfGp9PzehgAFqTmkrp5xBAGS';

export const TOKEN_METADATA: TokenMetadata[] = [
  { id: 'sol', name: 'Solana', ticker: '$SOL', icon: SOL_ICON, priceUsd: 175, mint: NATIVE_SOL_MINT, decimals: 9 },
  {
    id: 'otaku',
    name: 'OTAKU AI',
    ticker: '$OTAKU',
    icon: OTAKU_ICON,
    priceUsd: 0,
    mint: OTAKU_MINT,
    decimals: 9,
  },
  { id: 'usdc', name: 'USD Coin', ticker: '$USDC', icon: USDC_ICON, priceUsd: 1, mint: USDC_MINT, decimals: 6 },
  { id: 'usdt', name: 'Tether', ticker: '$USDT', icon: GENERIC_ICON, priceUsd: 1, mint: USDT_MINT, decimals: 6 },
  { id: 'jup', name: 'Jupiter', ticker: '$JUP', icon: JUP_ICON, priceUsd: 0.85, mint: JUP_MINT, decimals: 6 },
  { id: 'bonk', name: 'Bonk', ticker: '$BONK', icon: GENERIC_ICON, priceUsd: 0.00002, mint: BONK_MINT, decimals: 5 },
];

export function metadataByMint(mint: string): TokenMetadata | null {
  return TOKEN_METADATA.find((entry) => entry.mint === mint) ?? null;
}
