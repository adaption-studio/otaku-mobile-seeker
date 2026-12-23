import type { ImageProps } from 'expo-image';

export type DiscoverSection = 'tokens' | 'predict' | 'perps' | 'dapps';

export type DiscoverTab =
  | 'trending'
  | 'bookmarked'
  | 'volume'
  | 'stocks'
  | 'market_cap'
  | 'new'
  | 'top_gainers';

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

export type PredictCategory =
  | 'All'
  | 'Sports'
  | 'Crypto'
  | 'Politics'
  | 'Esports'
  | 'Culture'
  | 'Economics'
  | 'Tech'
  | 'Finance'
  | 'Weather'
  | 'Mentions';

export type PredictOutcome = {
  id: string;
  marketId?: string;
  name: string;
  probabilityPercent: number;
  noPricePercent?: number;
  priceCents?: number;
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
  volumeRawUsd?: number;
  imageUrl?: string;
  provider?: string;
  isLive?: boolean;
  isTeamMarket?: boolean;
  outcomesCount?: number;
  cadenceLabel?: string;
  scoreText?: string;
  periodText?: string;
  liveSubtitle?: string;
};

export type DiscoverPerpMarket = {
  id: string;
  symbol: string;
  baseAsset: string;
  underlyingName: string;
  iconUrl?: string;
  assetClass?: string;
  tags?: readonly string[];
  markPriceUsd: number;
  priceChangePercent: number;
  fundingRatePercent: number;
  openInterestUsd: number;
  volume24hUsd: number;
};

export type PredictFeedResult = {
  live: PredictMarket[];
  trending: PredictMarket[];
};
