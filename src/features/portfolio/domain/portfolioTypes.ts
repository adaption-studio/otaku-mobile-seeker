import type { ImageSourcePropType } from 'react-native';

export type TokenItem = {
  id: string;
  name: string;
  ticker: string;
  icon: ImageSourcePropType;
  balanceUsd: number;
  tokenAmount: number;
  priceChangePercent: number;
  timeframe: string;
  marketCap: number;
};

export type CollectibleItem = {
  id: string;
  name: string;
  collection: string;
  image: ImageSourcePropType;
  imageUrl?: string;
  description?: string;
  symbol?: string;
  collectionCoingeckoId?: string;
  floorPriceUsd?: number;
  volume24hUsd?: number;
  floorPriceSol?: number;
};

export type PortfolioSummary = {
  totalBalanceUsd: number;
  changePercent: number;
  username: string;
  walletAddress: string;
  avatarSource: ImageSourcePropType;
  balanceHistory?: number[];
};

export type PredictionHoldingItem = {
  id: string;
  marketId: string;
  eventId?: string;
  title: string;
  side: 'yes' | 'no';
  shares: string;
  valueUsd?: number;
  pnlUsd?: number;
  claimable: boolean;
  claimed: boolean;
  imageUrl?: string;
};

export type PerpPositionHoldingItem = {
  id: string;
  symbol: string;
  perpSide: 'long' | 'short';
  sizeBase: number;
  notionalUsd: number;
  entryPrice: number;
  markPrice: number;
  unrealizedPnlUsd: number;
  leverage?: number;
};

export type PortfolioTab = 'tokens' | 'collectibles' | 'perps' | 'predictions';

export type PromoBannerItem = {
  id: string;
  image: ImageSourcePropType;
  title: string;
};
