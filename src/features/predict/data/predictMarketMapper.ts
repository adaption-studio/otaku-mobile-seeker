import type { PredictMarketDetail } from '@/services/prediction/predictionApi';
import type {
  ExtendedPredictMarketDetail,
  PredictBadgeType,
  PredictOutcomeItem,
  PredictTimeframe,
  PredictTimeframeChartData,
} from '../domain/predictTypes';

const TIMEFRAMES: PredictTimeframe[] = ['1D', '1W', '1M', 'ALL'];

function formatVolumeUsd(volumeUsdc?: string | null): string {
  if (!volumeUsdc) {
    return '$0';
  }

  const parsed = Number(volumeUsdc);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return '$0';
  }

  return `$${Math.round(parsed).toLocaleString()}`;
}

function formatResolutionDate(timestamp?: number | string | null): string {
  if (!timestamp) {
    return 'Active';
  }

  const num = Number(timestamp);
  const date = Number.isFinite(num) && num > 0 ? new Date(num > 1e11 ? num : num * 1000) : new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return 'Active';
  }

  const day = date.getDate();
  const month = date.toLocaleString('en-US', { month: 'short' });
  const year = date.getFullYear();
  const time = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

  return `${day} ${month} ${year}, ${time}`;
}

function resolveBadgeType(title: string, category: string): PredictBadgeType {
  const lower = `${title} ${category}`.toLowerCase();

  if (lower.includes('bitcoin') || lower.includes('btc')) {
    return 'bitcoin';
  }

  if (lower.includes('crypto') || lower.includes('solana') || lower.includes('eth')) {
    return 'crypto';
  }

  return 'generic';
}

function parseDecimalPrice(priceStr?: string | null, fallback = 0.5): number {
  if (!priceStr) {
    return fallback;
  }

  const num = Number(priceStr);

  return Number.isFinite(num) && num > 0 && num < 1 ? num : fallback;
}

export function mapPantaMarketToExtendedDetail(market: PredictMarketDetail): ExtendedPredictMarketDetail {
  const currentYesPrice = parseDecimalPrice(
    market.yesPrice ?? market.primaryYesPrice ?? market.secondaryYesPrice,
    0.5,
  );

  const primaryYesPrice = parseDecimalPrice(market.primaryYesPrice, currentYesPrice);
  const secondaryYesPrice = parseDecimalPrice(market.secondaryYesPrice, currentYesPrice);

  const yesProb = Math.max(1, Math.min(99, Math.round(currentYesPrice * 100)));
  const noProb = 100 - yesProb;

  const yesMultiplier = `${(1 / currentYesPrice).toFixed(1)}x`;
  const noMultiplier = `${(1 / (1 - currentYesPrice)).toFixed(1)}x`;

  const outcomes: PredictOutcomeItem[] = [
    {
      id: 'yes',
      name: 'Yes',
      multiplier: yesMultiplier,
      probabilityPercent: yesProb,
      color: '#22C55E',
      avatarLetter: 'Y',
      isUp: true,
    },
    {
      id: 'no',
      name: 'No',
      multiplier: noMultiplier,
      probabilityPercent: noProb,
      color: '#EF4444',
      avatarLetter: 'N',
      isDown: true,
    },
  ];

  const primaryYesProb = Math.max(1, Math.min(99, Math.round(primaryYesPrice * 100)));
  const primaryNoProb = 100 - primaryYesProb;

  const secondaryYesProb = Math.max(1, Math.min(99, Math.round(secondaryYesPrice * 100)));
  const secondaryNoProb = 100 - secondaryYesProb;

  const charts: PredictTimeframeChartData[] = [
    {
      timeframe: '1D',
      points: [
        { x: 0, yes: secondaryYesProb, no: secondaryNoProb },
        { x: 1, yes: yesProb, no: noProb },
      ],
    },
    {
      timeframe: '1W',
      points: [
        { x: 0, yes: primaryYesProb, no: primaryNoProb },
        { x: 1, yes: secondaryYesProb, no: secondaryNoProb },
        { x: 2, yes: yesProb, no: noProb },
      ],
    },
    {
      timeframe: '1M',
      points: [
        { x: 0, yes: 50, no: 50 },
        { x: 1, yes: primaryYesProb, no: primaryNoProb },
        { x: 2, yes: secondaryYesProb, no: secondaryNoProb },
        { x: 3, yes: yesProb, no: noProb },
      ],
    },
    {
      timeframe: 'ALL',
      points: [
        { x: 0, yes: 50, no: 50 },
        { x: 1, yes: primaryYesProb, no: primaryNoProb },
        { x: 2, yes: secondaryYesProb, no: secondaryNoProb },
        { x: 3, yes: yesProb, no: noProb },
      ],
    },
  ];

  return {
    id: market.marketId,
    title: market.title,
    category: market.category,
    description: market.description.length > 0 ? market.description : `Prediction market for ${market.title}`,
    disclaimer: market.disclaimer,
    phase: market.phase,
    resolved: market.resolved,
    badgeType: resolveBadgeType(market.title, market.category),
    resolutionDateStr: formatResolutionDate(market.resolutionTime || market.endTime),
    volume24hUsd: formatVolumeUsd(market.volumeUsdc),
    outcomes,
    charts,
    timeframes: TIMEFRAMES,
    defaultTimeframe: 'ALL',
  };
}
