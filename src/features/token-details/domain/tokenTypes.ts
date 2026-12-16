import type { ImageProps } from 'expo-image';

export type TimeframeOption = '1H' | '6H' | '12H' | '24H' | '7D' | '30D' | 'ALL';

export type ChartMode = 'line' | 'candles';

export type TokenStats = {
  mcap: string;
  dex: string;
  top10: string;
  liq: string;
  snipper: string;
  holders: string;
  dev: string;
  risk: string;
  volumeLabel: string;
  volume24h: string;
  volume24hChange: string;
  volumeChangePositive: boolean;
};

export type TokenSocials = {
  website?: string;
  telegram?: string;
  discord?: string;
  x?: string;
};

export type CandleData = {
  open: number;
  high: number;
  low: number;
  close: number;
};

export type TokenDetails = {
  id: string;
  name: string;
  ticker: string;
  icon: ImageProps['source'];
  iconUrl?: string;
  priceUsd: number;
  changePercent: number;
  changeAmountUsd: number;
  history: Record<TimeframeOption, number[]>;
  candles?: Record<TimeframeOption, CandleData[]>;
  quickAiReview: string;
  stats: TokenStats;
  description: string;
  socials: TokenSocials;
};
