import type { SwapToken } from '../domain/swapTypes';

const TICKER_ICON = require('@/assets/swap-send-screen/ticker_icon.png');

const SOL_ICON = require('@/assets/swap-send-screen/sol_icon.png');

const USDC_ICON = require('@/assets/home-screen/token/usdc-token.png');

const JUP_ICON = require('@/assets/home-screen/token/jup-token.jpg');

const BONK_ICON = require('@/assets/home-screen/token/random-token.png');

export const MOCK_SWAP_TOKENS: SwapToken[] = [
  {
    id: 'ticker',
    name: 'Otaku',
    ticker: '$TICKER',
    icon: TICKER_ICON,
    priceUsd: 0.045,
    balance: 5000,
  },
  {
    id: 'sol',
    name: 'Solana',
    ticker: '$SOL',
    icon: SOL_ICON,
    priceUsd: 175.0,
    balance: 1.25,
  },
  {
    id: 'usdc',
    name: 'USD Coin',
    ticker: '$USDC',
    icon: USDC_ICON,
    priceUsd: 1.0,
    balance: 250.0,
  },
  {
    id: 'jup',
    name: 'Jupiter',
    ticker: '$JUP',
    icon: JUP_ICON,
    priceUsd: 0.85,
    balance: 120.0,
  },
  {
    id: 'bonk',
    name: 'Bonk',
    ticker: '$BONK',
    icon: BONK_ICON,
    priceUsd: 0.00002,
    balance: 1500000,
  },
];
