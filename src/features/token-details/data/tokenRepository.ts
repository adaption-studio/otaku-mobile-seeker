import type { TokenDetails } from '../domain/tokenTypes';

const DEFAULT_TOKEN_ICON = require('@/assets/home-screen/collectible/cat.jpg');

const TOKEN_ICONS = {
  sol: require('@/assets/home-screen/token/solana.png'),
  usdc: require('@/assets/home-screen/token/usdc-token.png'),
  otaku: require('@/assets/home-screen/token/otaku-token.png'),
  jup: require('@/assets/home-screen/token/jup-token.jpg'),
  bonke: require('@/assets/home-screen/collectible/cat.jpg'),
  cat: require('@/assets/home-screen/collectible/cat.jpg'),
  stick: require('@/assets/home-screen/token/random-token.png'),
  meow: require('@/assets/home-screen/token/froggy-token.jpg'),
};

const DEFAULT_1H_HISTORY = [
  256.0, 252.0, 258.0, 264.0, 260.0, 257.0, 265.0, 252.0, 254.0, 258.0, 251.0,
  262.0, 265.0, 259.0, 254.0, 257.0, 264.0, 262.0, 258.0, 254.0, 268.0, 264.0,
  272.0, 270.3,
];

const DEFAULT_6H_HISTORY = [
  248.0, 252.0, 250.0, 255.0, 253.0, 259.0, 262.0, 260.0, 265.0, 261.0, 268.0,
  264.0, 270.3,
];

const DEFAULT_12H_HISTORY = [
  242.0, 245.0, 240.0, 248.0, 252.0, 250.0, 256.0, 260.0, 258.0, 265.0, 268.0,
  270.3,
];

const DEFAULT_24H_HISTORY = [
  238.0, 242.0, 246.0, 244.0, 250.0, 254.0, 252.0, 258.0, 264.0, 262.0, 268.0,
  270.3,
];

const DEFAULT_7D_HISTORY = [
  210.0, 220.0, 218.0, 230.0, 225.0, 240.0, 255.0, 250.0, 262.0, 270.3,
];

const DEFAULT_30D_HISTORY = [
  180.0, 195.0, 190.0, 210.0, 225.0, 220.0, 240.0, 250.0, 260.0, 270.3,
];

const DEFAULT_ALL_HISTORY = [
  120.0, 140.0, 135.0, 160.0, 185.0, 210.0, 230.0, 245.0, 260.0, 270.3,
];

export const MOCK_TOKEN_DETAILS = {
  bonke: {
    id: 'bonke',
    name: 'Token',
    ticker: '$TICKER',
    icon: TOKEN_ICONS.bonke,
    priceUsd: 270.3,
    changePercent: 12.06,
    changeAmountUsd: 28.09,
    history: {
      '1H': DEFAULT_1H_HISTORY,
      '6H': DEFAULT_6H_HISTORY,
      '12H': DEFAULT_12H_HISTORY,
      '24H': DEFAULT_24H_HISTORY,
      '7D': DEFAULT_7D_HISTORY,
      '30D': DEFAULT_30D_HISTORY,
      ALL: DEFAULT_ALL_HISTORY,
    },
    quickAiReview:
      'Quick AI review\nThis look like a solid token with active X community',
    stats: {
      mcap: '$384M',
      dex: 'Paid',
      top10: '35%',
      liq: '$6.9M',
      snipper: '-',
      holders: '1.3k',
      dev: '0%',
      risk: 'Low',
      volume24h: '$402K',
      volume24hChange: '+42%',
    },
    description:
      'Description\n$BONKE is a community driven token to enable bullish market on solana',
    socials: {
      website: 'https://solana.com',
      telegram: 'https://t.me',
      discord: 'https://discord.gg',
      x: 'https://x.com',
    },
  },
  sol: {
    id: 'sol',
    name: 'Solana',
    ticker: '$SOL',
    icon: TOKEN_ICONS.sol,
    priceUsd: 270.3,
    changePercent: 12.06,
    changeAmountUsd: 28.09,
    history: {
      '1H': DEFAULT_1H_HISTORY,
      '6H': DEFAULT_6H_HISTORY,
      '12H': DEFAULT_12H_HISTORY,
      '24H': DEFAULT_24H_HISTORY,
      '7D': DEFAULT_7D_HISTORY,
      '30D': DEFAULT_30D_HISTORY,
      ALL: DEFAULT_ALL_HISTORY,
    },
    quickAiReview:
      'Quick AI review\nHigh throughput L1 with booming DeFi, DEX volume and Seeker mobile ecosystem',
    stats: {
      mcap: '$126B',
      dex: 'Verified',
      top10: '12%',
      liq: '$840M',
      snipper: '-',
      holders: '4.8M',
      dev: '0%',
      risk: 'Low',
      volume24h: '$4.2B',
      volume24hChange: '+18%',
    },
    description:
      'Solana is a decentralized blockchain built to enable scalable, user-friendly apps for the world.',
    socials: {
      website: 'https://solana.com',
      telegram: 'https://t.me/solana',
      discord: 'https://discord.gg/solana',
      x: 'https://x.com/solana',
    },
  },
  usdc: {
    id: 'usdc',
    name: 'USD Coin',
    ticker: '$USDC',
    icon: TOKEN_ICONS.usdc,
    priceUsd: 1.0,
    changePercent: 0.01,
    changeAmountUsd: 0.0001,
    history: {
      '1H': [1.0, 1.0, 1.0, 1.0, 1.0],
      '6H': [1.0, 1.0, 1.0, 1.0, 1.0],
      '12H': [1.0, 1.0, 1.0, 1.0, 1.0],
      '24H': [1.0, 1.0, 1.0, 1.0, 1.0],
      '7D': [1.0, 1.0, 1.0, 1.0, 1.0],
      '30D': [1.0, 1.0, 1.0, 1.0, 1.0],
      ALL: [1.0, 1.0, 1.0, 1.0, 1.0],
    },
    quickAiReview:
      'Quick AI review\nFully collateralized digital dollar with deep Solana liquidity',
    stats: {
      mcap: '$38B',
      dex: 'Verified',
      top10: '18%',
      liq: '$1.2B',
      snipper: '-',
      holders: '2.1M',
      dev: '0%',
      risk: 'Low',
      volume24h: '$1.8B',
      volume24hChange: '+2%',
    },
    description:
      'USDC is a digital stablecoin pegged to the United States dollar and backed by cash and US treasuries.',
    socials: {
      website: 'https://circle.com',
      x: 'https://x.com/circle',
    },
  },
  otaku: {
    id: 'otaku',
    name: 'Otaku',
    ticker: '$OTAKU',
    icon: TOKEN_ICONS.otaku,
    priceUsd: 0.45,
    changePercent: 8.42,
    changeAmountUsd: 0.035,
    history: {
      '1H': DEFAULT_1H_HISTORY.map((v) => (v / 270.3) * 0.45),
      '6H': DEFAULT_6H_HISTORY.map((v) => (v / 270.3) * 0.45),
      '12H': DEFAULT_12H_HISTORY.map((v) => (v / 270.3) * 0.45),
      '24H': DEFAULT_24H_HISTORY.map((v) => (v / 270.3) * 0.45),
      '7D': DEFAULT_7D_HISTORY.map((v) => (v / 270.3) * 0.45),
      '30D': DEFAULT_30D_HISTORY.map((v) => (v / 270.3) * 0.45),
      ALL: DEFAULT_ALL_HISTORY.map((v) => (v / 270.3) * 0.45),
    },
    quickAiReview:
      'Quick AI review\nNative governance token powering the Otaku mobile financial ecosystem on Seeker',
    stats: {
      mcap: '$45M',
      dex: 'Paid',
      top10: '24%',
      liq: '$5.4M',
      snipper: '-',
      holders: '14.2k',
      dev: '0%',
      risk: 'Low',
      volume24h: '$820K',
      volume24hChange: '+34%',
    },
    description:
      '$OTAKU is the ecosystem utility token connecting web3 mobile agents and community traders.',
    socials: {
      website: 'https://otaku.finance',
      telegram: 'https://t.me/otakufinance',
      x: 'https://x.com/otakufinance',
    },
  },
} satisfies Record<string, TokenDetails>;

function isKnownMockKey(key: string): key is keyof typeof MOCK_TOKEN_DETAILS {
  return Object.prototype.hasOwnProperty.call(MOCK_TOKEN_DETAILS, key);
}

function isKnownIconKey(key: string): key is keyof typeof TOKEN_ICONS {
  return Object.prototype.hasOwnProperty.call(TOKEN_ICONS, key);
}

export const tokenRepository = {
  getTokenDetails(id: string): TokenDetails {
    const cleanId = id.toLowerCase();

    if (isKnownMockKey(cleanId)) {
      return MOCK_TOKEN_DETAILS[cleanId];
    }

    const icon = isKnownIconKey(cleanId) ? TOKEN_ICONS[cleanId] : DEFAULT_TOKEN_ICON;

    // Fallback: Return standard template matching Figma design
    return {
      id: cleanId,
      name: cleanId.toUpperCase(),
      ticker: `$${cleanId.toUpperCase()}`,
      icon,
      priceUsd: 270.3,
      changePercent: 12.06,
      changeAmountUsd: 28.09,
      history: {
        '1H': DEFAULT_1H_HISTORY,
        '6H': DEFAULT_6H_HISTORY,
        '12H': DEFAULT_12H_HISTORY,
        '24H': DEFAULT_24H_HISTORY,
        '7D': DEFAULT_7D_HISTORY,
        '30D': DEFAULT_30D_HISTORY,
        ALL: DEFAULT_ALL_HISTORY,
      },
      quickAiReview:
        'Quick AI review\nThis look like a solid token with active X community',
      stats: {
        mcap: '$384M',
        dex: 'Paid',
        top10: '35%',
        liq: '$6.9M',
        snipper: '-',
        holders: '1.3k',
        dev: '0%',
        risk: 'Low',
        volume24h: '$402K',
        volume24hChange: '+42%',
      },
      description: `Description\n$${cleanId.toUpperCase()} is a community driven token to enable bullish market on solana`,
      socials: {
        website: 'https://solana.com',
        telegram: 'https://t.me',
        discord: 'https://discord.gg',
        x: 'https://x.com',
      },
    };
  },
};
