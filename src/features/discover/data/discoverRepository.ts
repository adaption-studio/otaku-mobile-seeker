import type { DiscoverTab, DiscoverToken } from '../domain/discoverTypes';

const TOKEN_ICONS = {
  sol: require('@/assets/home-screen/token/solana.png'),
  usdc: require('@/assets/home-screen/token/usdc-token.png'),
  otaku: require('@/assets/home-screen/token/otaku-token.png'),
  jup: require('@/assets/home-screen/token/jup-token.jpg'),
  cat: require('@/assets/home-screen/collectible/cat.jpg'),
  froggy: require('@/assets/home-screen/token/froggy-token.jpg'),
  random: require('@/assets/home-screen/token/random-token.png'),
};

export const MOCK_DISCOVER_TOKENS: DiscoverToken[] = [
  {
    id: 'sol',
    name: 'Solana',
    ticker: '$SOL',
    icon: TOKEN_ICONS.sol,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 18500000,
    createdAt: 1700000000000,
  },
  {
    id: 'tick-usdc',
    name: 'Token Name',
    ticker: '$TICK',
    icon: TOKEN_ICONS.usdc,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 12400000,
    createdAt: 1705000000000,
  },
  {
    id: 'tick-otaku',
    name: 'Token Name',
    ticker: '$TICK',
    icon: TOKEN_ICONS.otaku,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 9600000,
    createdAt: 1710000000000,
  },
  {
    id: 'tick-jup',
    name: 'Token Name',
    ticker: '$TICK',
    icon: TOKEN_ICONS.jup,
    priceUsd: 0.045,
    priceChangePercent: -0.2,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 8100000,
    createdAt: 1715000000000,
  },
  {
    id: 'stick-cat',
    name: 'Token Name',
    ticker: '$STICK',
    icon: TOKEN_ICONS.cat,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 5300000,
    createdAt: 1720000000000,
  },
  {
    id: 'stick-froggy',
    name: 'Token Name',
    ticker: '$STICK',
    icon: TOKEN_ICONS.froggy,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 3900000,
    createdAt: 1725000000000,
  },
  {
    id: 'stick-gengar',
    name: 'Token Name',
    ticker: '$STICK',
    icon: TOKEN_ICONS.random,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 2100000,
    createdAt: 1730000000000,
  },
  {
    id: 'bonk',
    name: 'Bonk',
    ticker: '$BONK',
    icon: TOKEN_ICONS.random,
    priceUsd: 0.000024,
    priceChangePercent: 41.8,
    timeframe: '1h',
    marketCap: 1600000000,
    volume24h: 85000000,
    createdAt: 1731000000000,
  },
  {
    id: 'ray',
    name: 'Raydium',
    ticker: '$RAY',
    icon: TOKEN_ICONS.otaku,
    priceUsd: 1.84,
    priceChangePercent: 35.2,
    timeframe: '1h',
    marketCap: 480000000,
    volume24h: 42000000,
    createdAt: 1732000000000,
  },
  {
    id: 'drift',
    name: 'Drift Protocol',
    ticker: '$DRIFT',
    icon: TOKEN_ICONS.jup,
    priceUsd: 0.95,
    priceChangePercent: 28.4,
    timeframe: '1h',
    marketCap: 240000000,
    volume24h: 19000000,
    createdAt: 1733000000000,
  },
  {
    id: 'popcat',
    name: 'Popcat',
    ticker: '$POPCAT',
    icon: TOKEN_ICONS.cat,
    priceUsd: 1.12,
    priceChangePercent: 16.5,
    timeframe: '1h',
    marketCap: 1100000000,
    volume24h: 68000000,
    createdAt: 1734000000000,
  },
  {
    id: 'jto',
    name: 'Jito',
    ticker: '$JTO',
    icon: TOKEN_ICONS.sol,
    priceUsd: 2.45,
    priceChangePercent: 12.1,
    timeframe: '1h',
    marketCap: 310000000,
    volume24h: 27000000,
    createdAt: 1735000000000,
  },
];

export const discoverRepository = {
  getTokens(tab: DiscoverTab = 'trending'): DiscoverToken[] {
    const tokens = [...MOCK_DISCOVER_TOKENS];

    switch (tab) {
      case 'top_gainers':
        return tokens.sort((a, b) => b.priceChangePercent - a.priceChangePercent);
      case 'volume':
        return tokens.sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0));
      case 'new':
        return tokens.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
      case 'trending':
      default:
        return tokens;
    }
  },
};
