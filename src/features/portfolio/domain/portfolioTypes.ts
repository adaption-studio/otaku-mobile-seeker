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

export type PortfolioTab = 'tokens' | 'collectibles';

export type PromoBannerItem = {
  id: string;
  image: ImageSourcePropType;
  title: string;
};
