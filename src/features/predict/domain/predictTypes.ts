import type { PredictPhase } from '@/services/prediction/predictionApi';

export type PredictTimeframe = '1D' | '1W' | '1M' | 'ALL' | 'LIVE' | '15M' | '1H';

export interface PredictOutcomeItem {
  id: string;
  name: string;
  multiplier: string;
  probabilityPercent: number;
  color: string;
  avatarLetter?: string;
  isUp?: boolean;
  isDown?: boolean;
}

export interface PredictChartSeriesPoint {
  x: number;
  [outcomeKey: string]: number;
}

export interface PredictTimeframeChartData {
  timeframe: PredictTimeframe;
  points: PredictChartSeriesPoint[];
}

export type PredictBadgeType = 'bitcoin' | 'crypto' | 'generic';

export interface ExtendedPredictMarketDetail {
  id: string;
  title: string;
  category: string;
  description: string;
  disclaimer?: string;
  phase: PredictPhase;
  resolved: boolean;
  badgeType: PredictBadgeType;
  resolutionDateStr: string;
  volume24hUsd: string;

  // Crypto / live price markets
  isPriceMarket?: boolean;
  currentPrice?: string;
  priceTarget?: string;
  priceChangeDiff?: string;
  countdownSeconds?: number;

  outcomes: PredictOutcomeItem[];
  charts: PredictTimeframeChartData[];
  timeframes: PredictTimeframe[];
  defaultTimeframe: PredictTimeframe;
}

export interface PredictOrderQuotePreview {
  quoteId: string;
  amountUsdc: string;
  side: 'yes' | 'no';
  outcomeName: string;
  multiplier: string;
  probabilityPercent: number;
  shares: string;
  avgPrice: string;
  feeUsdc: string;
  expiresAt: string;
}
