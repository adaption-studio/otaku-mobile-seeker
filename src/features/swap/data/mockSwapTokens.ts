import {
  BONK_MINT,
  JUP_MINT,
  NATIVE_SOL_MINT,
  OTAKU_MINT,
  USDC_MINT,
} from '@/shared/tokens/tokenMetadata';
import type { SwapToken } from '../domain/swapTypes';

const OTAKU_ICON = require('@/assets/home-screen/token/otaku-token.png');

const SOL_ICON = require('@/assets/swap-send-screen/sol_icon.png');

const USDC_ICON = require('@/assets/home-screen/token/usdc-token.png');

const JUP_ICON = require('@/assets/home-screen/token/jup-token.jpg');

const BONK_ICON = require('@/assets/home-screen/token/random-token.png');

/**
 * Fallback token list used only before real holdings load (or when offline).
 * The picker prefers `useWalletTokens()` output.
 */
export const MOCK_SWAP_TOKENS: SwapToken[] = [
  {
    id: 'otaku',
    name: 'OTAKU AI',
    ticker: '$OTAKU',
    icon: OTAKU_ICON,
    priceUsd: 0.045,
    balance: 5000,
    mint: OTAKU_MINT,
    decimals: 9,
  },
  {
    id: 'sol',
    name: 'Solana',
    ticker: '$SOL',
    icon: SOL_ICON,
    priceUsd: 175.0,
    balance: 1.25,
    mint: NATIVE_SOL_MINT,
    decimals: 9,
  },
  {
    id: 'usdc',
    name: 'USD Coin',
    ticker: '$USDC',
    icon: USDC_ICON,
    priceUsd: 1.0,
    balance: 250.0,
    mint: USDC_MINT,
    decimals: 6,
  },
  {
    id: 'jup',
    name: 'Jupiter',
    ticker: '$JUP',
    icon: JUP_ICON,
    priceUsd: 0.85,
    balance: 120.0,
    mint: JUP_MINT,
    decimals: 6,
  },
  {
    id: 'bonk',
    name: 'Bonk',
    ticker: '$BONK',
    icon: BONK_ICON,
    priceUsd: 0.00002,
    balance: 1500000,
    mint: BONK_MINT,
    decimals: 5,
  },
];
