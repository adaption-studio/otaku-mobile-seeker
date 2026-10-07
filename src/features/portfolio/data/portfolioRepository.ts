import type {
  CollectibleItem,
  PortfolioSummary,
  PromoBannerItem,
  TokenItem,
} from '@/features/portfolio/domain/portfolioTypes';

const DONKEY_AVATAR = require('@/assets/home-screen/donkey_avatar.png');

const ADS_BANNER_1 = require('@/assets/home-screen/ads-1.png');

const TOKEN_ICONS = {
  sol: require('@/assets/home-screen/token/solana.png'),
  usdc: require('@/assets/home-screen/token/usdc-token.png'),
  otaku: require('@/assets/home-screen/token/otaku-token.png'),
  jup: require('@/assets/home-screen/token/jup-token.jpg'),
  froggy: require('@/assets/home-screen/token/froggy-token.jpg'),
  random: require('@/assets/home-screen/token/random-token.png'),
};

const COLLECTIBLE_IMAGES = {
  cat: require('@/assets/home-screen/collectible/cat.jpg'),
  c94: require('@/assets/home-screen/collectible/c94f81aa34f241f9cbde0be7777c38a6ec6d5622.png'),
  img33: require('@/assets/home-screen/collectible/33b7f57fc5c241148df30b441ff122310574a7d1.jpg'),
  img36: require('@/assets/home-screen/collectible/36a9ae90a8c1bdb96283f7534f45c99093d873e1.jpg'),
  img78: require('@/assets/home-screen/collectible/782b0ab02731d14b8cd6484f794ee4c868e9843e.png'),
  e9a: require('@/assets/home-screen/collectible/e9a9f60360c79ffe1213c22a980a882f3b5832dd (1).jpg'),
  fd1: require('@/assets/home-screen/collectible/fd1c23bdc22a1c6d3039e76c6bc96ae8d66a2dbd.png'),
};

export const MOCK_SUMMARY: PortfolioSummary = {
  totalBalanceUsd: 270.30,
  changePercent: 2.06,
  username: '@uselesstrader',
  walletAddress: '7xKXtg2CW87d9aLk4fNm45Xp9Zg8hR3t4b9qSeeker',
  avatarSource: DONKEY_AVATAR,
  balanceHistory: [
    260.0, 256.0, 257.0, 262.0, 258.0, 255.0, 259.0, 256.0, 258.0, 253.0,
    270.0, 263.0, 274.0, 250.0, 270.30,
  ],
};

export const MOCK_PROMO_BANNER: PromoBannerItem = {
  id: 'promo-1',
  image: ADS_BANNER_1,
  title: 'Feb 15th Special',
};

export const MOCK_TOKENS: TokenItem[] = [
  {
    id: 'sol',
    name: 'Solana',
    ticker: '$SOL',
    icon: TOKEN_ICONS.sol,
    balanceUsd: 218.75,
    tokenAmount: 1.25,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
  },
  {
    id: 'usdc',
    name: 'USD Coin',
    ticker: '$USDC',
    icon: TOKEN_ICONS.usdc,
    balanceUsd: 45.00,
    tokenAmount: 45.0,
    priceChangePercent: 0.01,
    timeframe: '1h',
    marketCap: 35000000000,
  },
  {
    id: 'otaku',
    name: 'Otaku Protocol Super Long Token Name Example',
    ticker: '$OTAKU',
    icon: TOKEN_ICONS.otaku,
    balanceUsd: 10000000.00,
    tokenAmount: 500000000,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
  },
  {
    id: 'jup',
    name: 'Jupiter',
    ticker: '$JUP',
    icon: TOKEN_ICONS.jup,
    balanceUsd: 0.045,
    tokenAmount: 0.05,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
  },
  {
    id: 'froggy',
    name: 'Froggy Stick',
    ticker: '$STICK',
    icon: TOKEN_ICONS.froggy,
    balanceUsd: 0.045,
    tokenAmount: 12000,
    priceChangePercent: -0.20,
    timeframe: '1h',
    marketCap: 580000,
  },
  {
    id: 'random',
    name: 'Cat in Dogs World',
    ticker: '$MEOW',
    icon: TOKEN_ICONS.random,
    balanceUsd: 6.45,
    tokenAmount: 85000,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
  },
];

export const MOCK_COLLECTIBLES: CollectibleItem[] = [
  {
    id: 'nft-1',
    name: 'Mad Lads #4892',
    collection: 'Mad Lads',
    image: COLLECTIBLE_IMAGES.cat,
    floorPriceSol: 64.5,
  },
  {
    id: 'nft-2',
    name: 'Claynosaurz #1024',
    collection: 'Claynosaurz',
    image: COLLECTIBLE_IMAGES.c94,
    floorPriceSol: 18.2,
  },
  {
    id: 'nft-3',
    name: 'Famous Fox #892',
    collection: 'Famous Fox Federation',
    image: COLLECTIBLE_IMAGES.img33,
    floorPriceSol: 12.8,
  },
  {
    id: 'nft-4',
    name: 'SMB Gen3 #551',
    collection: 'SMB Gen3',
    image: COLLECTIBLE_IMAGES.img36,
    floorPriceSol: 8.5,
  },
  {
    id: 'nft-5',
    name: 'Tensorian #2041',
    collection: 'Tensorians',
    image: COLLECTIBLE_IMAGES.img78,
    floorPriceSol: 5.2,
  },
  {
    id: 'nft-6',
    name: 'Retardio Cousins #420',
    collection: 'Retardio Cousins',
    image: COLLECTIBLE_IMAGES.e9a,
    floorPriceSol: 22.0,
  },
  {
    id: 'nft-7',
    name: 'Degen Ape #7801',
    collection: 'Degen Ape Academy',
    image: COLLECTIBLE_IMAGES.fd1,
    floorPriceSol: 15.4,
  },
];
