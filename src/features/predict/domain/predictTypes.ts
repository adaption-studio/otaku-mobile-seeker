import type { PredictPhase } from '@/services/prediction/predictionApi';

export type PredictTimeframe = '1H' | '6H' | '1D' | '1W' | '1M' | 'MAX' | 'ALL' | 'LIVE' | '15M';

export interface PredictOutcomeItem {
  id: string;
  marketId?: string;
  name: string;
  multiplier: string;
  probabilityPercent: number;
  yesPriceCents?: number;
  noPriceCents?: number;
  volumeUsdFormatted?: string;
  imageUrl?: string;
  side?: 'yes' | 'no';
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
  imageUrl?: string;
  providerLabel?: string;
  isMultiOutcome?: boolean;
  isLive?: boolean;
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
