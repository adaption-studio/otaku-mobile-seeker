import type { ImageProps } from 'expo-image';

export type DiscoverSection = 'tokens' | 'predict' | 'dapps';

export type DiscoverTab = 'trending' | 'top_gainers' | 'volume' | 'new';

export type DiscoverToken = {
  id: string;
  name: string;
  ticker: string;
  icon: ImageProps['source'];
  priceUsd: number;
  priceChangePercent: number;
  timeframe: string;
  marketCap: number;
  volume24h?: number;
  createdAt?: number;
};

export type DappCategory = 'All' | 'DeFi' | 'Tools' | 'Marketplace' | 'Trading';

export type DappSortOption = 'rank' | 'name';

export type DappSite = {
  id: string;
  name: string;
  category: Exclude<DappCategory, 'All'>;
  description?: string;
  icon?: ImageProps['source'];
  iconLetter?: string;
  iconBgColor?: string;
  url: string;
  rank: number;
  isSolanaNative?: boolean;
};

export type PredictCategory = 'All' | 'Politics' | 'Crypto' | 'Sports' | 'Culture';

export type PredictOutcome = {
  id: string;
  name: string;
  probabilityPercent: number;
  icon?: ImageProps['source'];
  iconLetter?: string;
  iconBgColor?: string;
};

export type PredictMarket = {
  id: string;
  title: string;
  category: Exclude<PredictCategory, 'All'>;
  expiryDate: string;
  url: string;
  outcomes: PredictOutcome[];
  volumeUsd?: string;
};
