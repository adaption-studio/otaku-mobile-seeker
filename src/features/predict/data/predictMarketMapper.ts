import type {
  JupiterPredictChildMarketDto,
  JupiterPredictEventDto,
  PredictMarketApiPayload,
  PredictMarketDetail,
} from '@/services/prediction/predictionApi';
import type {
  ExtendedPredictMarketDetail,
  PredictBadgeType,
  PredictChartSeriesPoint,
  PredictOutcomeItem,
  PredictTimeframe,
  PredictTimeframeChartData,
} from '../domain/predictTypes';

const EVENT_TIMEFRAMES: PredictTimeframe[] = ['1H', '6H', '1D', '1W', '1M', 'MAX'];

const OUTCOME_COLORS = ['#3B82F6', '#EF4444', '#22C55E', '#A855F7', '#F59E0B', '#06B6D4'];

function formatCompactUsd(amountUsd: number): string {
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    return '$0';
  }

  if (amountUsd >= 1_000_000_000) {
    return `$${(amountUsd / 1_000_000_000).toFixed(2)}B`;
  }

  if (amountUsd >= 1_000_000) {
    return `$${(amountUsd / 1_000_000).toFixed(2)}M`;
  }

  if (amountUsd >= 1_000) {
    return `$${(amountUsd / 1_000).toFixed(1)}K`;
  }

  return `$${Math.round(amountUsd).toLocaleString()}`;
}

function parseMicroUsd(raw?: string | number | null): number {
  if (raw === null || raw === undefined) {
    return 0;
  }

  const num = Number(raw);

  if (!Number.isFinite(num) || num <= 0) {
    return 0;
  }

  return num / 1_000_000;
}

function formatResolutionDate(timestamp?: number | string | null): string {
  if (!timestamp) {
    return 'Active';
  }

  const num = Number(timestamp);

  const date =
    Number.isFinite(num) && num > 0
      ? new Date(num > 1e11 ? num : num * 1000)
      : new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return 'Active';
  }

  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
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

function isJupiterEvent(payload: PredictMarketApiPayload): payload is JupiterPredictEventDto {
  return 'eventId' in payload && Array.isArray(payload.markets);
}

function isJupiterChildMarket(
  payload: PredictMarketApiPayload,
): payload is JupiterPredictChildMarketDto {
  return 'pricing' in payload && 'marketId' in payload && !('yesPrice' in payload);
}

function buildMultiOutcomeCharts(outcomes: PredictOutcomeItem[]): PredictTimeframeChartData[] {
  const topOutcomes = outcomes.slice(0, 3);

  const buildSeries = (steps: number, spread: number): PredictChartSeriesPoint[] => {
    const points: PredictChartSeriesPoint[] = [];

    for (let i = 0; i < steps; i += 1) {
      const progress = steps <= 1 ? 1 : i / (steps - 1);
      const point: PredictChartSeriesPoint = { x: i };

      for (let idx = 0; idx < topOutcomes.length; idx += 1) {
        const outcome = topOutcomes[idx];
        const target = outcome.probabilityPercent;
        const wave = Math.sin((progress * Math.PI * 2) + idx * 1.4) * spread * (1 - progress);
        point[outcome.id] = Math.max(0, Math.min(100, Number((target + wave).toFixed(1))));
      }

      points.push(point);
    }

    return points;
  };

  return [
    { timeframe: '1H', points: buildSeries(12, 1.5) },
    { timeframe: '6H', points: buildSeries(14, 2.5) },
    { timeframe: '1D', points: buildSeries(16, 3.5) },
    { timeframe: '1W', points: buildSeries(18, 5.0) },
    { timeframe: '1M', points: buildSeries(20, 6.5) },
    { timeframe: 'MAX', points: buildSeries(22, 8.0) },
  ];
}

function pickImageUrl(...candidates: Array<string | null | undefined>): string | undefined {
  for (const candidate of candidates) {
    if (candidate !== null && candidate !== undefined) {
      const trimmed = candidate.trim();

      if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
        return trimmed;
      }
    }
  }

  return undefined;
}

function mapJupiterChildToOutcome(
  child: JupiterPredictChildMarketDto,
  index: number,
  fallbackImageUrl?: string,
): PredictOutcomeItem {
  const buyYesUsd = parseMicroUsd(child.pricing?.buyYesPriceUsd);
  const buyNoUsd = parseMicroUsd(child.pricing?.buyNoPriceUsd);
  const yesPrice = buyYesUsd > 0 && buyYesUsd <= 1 ? buyYesUsd : 0.5;
  const noPrice = buyNoUsd > 0 && buyNoUsd <= 1 ? buyNoUsd : Math.max(0.001, 1 - yesPrice);

  const probPct = Number((yesPrice * 100).toFixed(1));
  const roundedProb = probPct < 1 && probPct > 0 ? 0.5 : Math.round(probPct);
  const yesCents = Number((yesPrice * 100).toFixed(1));
  const noCents = Number((noPrice * 100).toFixed(1));
  const volumeUsd = child.pricing?.volume ?? 0;

  return {
    id: child.marketId,
    marketId: child.marketId,
    name: child.title,
    multiplier: `${(1 / Math.max(0.01, yesPrice)).toFixed(1)}x`,
    probabilityPercent: roundedProb,
    yesPriceCents: yesCents,
    noPriceCents: noCents,
    volumeUsdFormatted: formatCompactUsd(volumeUsd),
    imageUrl: pickImageUrl(
      child.imageUrl,
      child.metadata?.imageUrl,
      child.image,
      child.icon,
      fallbackImageUrl,
    ),
    color: OUTCOME_COLORS[index % OUTCOME_COLORS.length] ?? '#3B82F6',
    avatarLetter: child.title.slice(0, 1).toUpperCase(),
  };
}

function mapJupiterEventToExtendedDetail(
  event: JupiterPredictEventDto,
): ExtendedPredictMarketDetail {
  const rawMarkets = (event.markets ?? []).filter((m) => m.status !== 'cancelled');
  const firstMarket = rawMarkets[0];

  const eventImageUrl = pickImageUrl(
    event.metadata?.imageUrl,
    event.imageUrl,
    event.image,
    event.icon,
    firstMarket?.imageUrl,
    firstMarket?.metadata?.imageUrl,
    firstMarket?.image,
    firstMarket?.icon,
  );

  const title = event.metadata?.title ?? event.eventId;
  const category = event.category ?? 'prediction';

  const mappedOutcomes = rawMarkets
    .map((m, idx) => mapJupiterChildToOutcome(m, idx, eventImageUrl))
    .sort((a, b) => b.probabilityPercent - a.probabilityPercent)
    .map((item, idx) => ({
      ...item,
      color: OUTCOME_COLORS[idx % OUTCOME_COLORS.length] ?? item.color,
    }));

  const providerRaw = firstMarket?.provider ?? event.metadata?.series ?? 'Polymarket';

  const providerLabel =
    providerRaw.length > 0
      ? `${providerRaw.charAt(0).toUpperCase()}${providerRaw.slice(1)}`
      : 'Polymarket';

  const totalVolumeUsd = parseMicroUsd(event.volumeUsd);
  const vol24hUsd = parseMicroUsd(event.volume24hr);
  const displayVolume = totalVolumeUsd > 0 ? formatCompactUsd(totalVolumeUsd) : formatCompactUsd(vol24hUsd);

  const rulesText =
    firstMarket?.rulesPrimary?.trim() ||
    event.closeCondition?.trim() ||
    `Prediction market for ${title}`;

  return {
    id: event.eventId,
    title,
    category,
    description: rulesText,
    disclaimer: event.closeCondition,
    imageUrl: eventImageUrl,
    providerLabel,
    isMultiOutcome: mappedOutcomes.length > 1,
    isLive: event.isLive === true || event.metadata?.isLive === true,
    phase: event.isActive === false ? 'resolved' : 'primary',
    resolved: event.isActive === false,
    badgeType: resolveBadgeType(title, category),
    resolutionDateStr: formatResolutionDate(event.metadata?.closeTime ?? firstMarket?.closeTime),
    volume24hUsd: displayVolume,
    outcomes: mappedOutcomes,
    charts: buildMultiOutcomeCharts(mappedOutcomes),
    timeframes: EVENT_TIMEFRAMES,
    defaultTimeframe: '1M',
  };
}

function mapJupiterSingleMarketToExtendedDetail(
  market: JupiterPredictChildMarketDto,
): ExtendedPredictMarketDetail {
  const resolvedImage = pickImageUrl(
    market.imageUrl,
    market.metadata?.imageUrl,
    market.image,
    market.icon,
  );

  const outcome = mapJupiterChildToOutcome(market, 0, resolvedImage);
  const providerRaw = market.provider ?? 'Polymarket';
  const providerLabel = `${providerRaw.charAt(0).toUpperCase()}${providerRaw.slice(1)}`;

  return {
    id: market.marketId,
    title: market.title,
    category: 'prediction',
    description: market.rulesPrimary?.trim() || `Prediction market for ${market.title}`,
    imageUrl: resolvedImage,
    providerLabel,
    isMultiOutcome: false,
    isLive: false,
    phase: market.status === 'closed' || market.result !== null ? 'resolved' : 'primary',
    resolved: market.status === 'closed' || market.result !== null,
    badgeType: resolveBadgeType(market.title, 'prediction'),
    resolutionDateStr: formatResolutionDate(market.closeTime),
    volume24hUsd: outcome.volumeUsdFormatted ?? '$0',
    outcomes: [outcome],
    charts: buildMultiOutcomeCharts([outcome]),
    timeframes: EVENT_TIMEFRAMES,
    defaultTimeframe: '1M',
  };
}

export function mapPantaMarketToExtendedDetail(
  payload: PredictMarketApiPayload,
): ExtendedPredictMarketDetail {
  if (isJupiterEvent(payload)) {
    return mapJupiterEventToExtendedDetail(payload);
  }

  if (isJupiterChildMarket(payload)) {
    return mapJupiterSingleMarketToExtendedDetail(payload);
  }

  const market: PredictMarketDetail = payload;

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
      marketId: market.marketId,
      name: 'Yes',
      multiplier: yesMultiplier,
      probabilityPercent: yesProb,
      yesPriceCents: yesProb,
      noPriceCents: noProb,
      color: '#22C55E',
      avatarLetter: 'Y',
      isUp: true,
    },
    {
      id: 'no',
      marketId: market.marketId,
      name: 'No',
      multiplier: noMultiplier,
      probabilityPercent: noProb,
      yesPriceCents: yesProb,
      noPriceCents: noProb,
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

  const parsedVol = Number(market.volumeUsdc);

  return {
    id: market.marketId,
    title: market.title,
    category: market.category,
    description:
      market.description.length > 0 ? market.description : `Prediction market for ${market.title}`,
    disclaimer: market.disclaimer,
    imageUrl: market.images[0],
    providerLabel: 'Jupiter Prediction',
    isMultiOutcome: false,
    phase: market.phase,
    resolved: market.resolved,
    badgeType: resolveBadgeType(market.title, market.category),
    resolutionDateStr: formatResolutionDate(market.resolutionTime || market.endTime),
    volume24hUsd:
      Number.isFinite(parsedVol) && parsedVol > 0
        ? `$${Math.round(parsedVol).toLocaleString()}`
        : '$0',
    outcomes,
    charts,
    timeframes: ['1D', '1W', '1M', 'ALL'],
    defaultTimeframe: 'ALL',
  };
}
