import type { ImageProps } from 'expo-image';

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
