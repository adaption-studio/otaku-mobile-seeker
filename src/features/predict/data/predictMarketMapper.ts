import type {
  JupiterPredictChildMarketDto,
  JupiterPredictEventDto,
  PredictMarketApiPayload,
  PredictMarketDetail,
  PredictMarketHistoryResponse,
} from '@/services/prediction/predictionApi';
import type {
  ExtendedPredictMarketDetail,
  PredictBadgeType,
  PredictChartSeriesPoint,
  PredictOutcomeItem,
  PredictTimeframe,
  PredictTimeframeChartData,
} from '../domain/predictTypes';

const EVENT_TIMEFRAMES: PredictTimeframe[] = ['1D', '1W', '1M', 'ALL'];

const OUTCOME_COLORS = ['#A3E635', '#38BDF8', '#FB7185', '#C084FC', '#FBBF24', '#2DD4BF'];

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
  return 'markets' in payload && Array.isArray(payload.markets);
}

function isJupiterChildMarket(
  payload: PredictMarketApiPayload,
): payload is JupiterPredictChildMarketDto {
  return 'pricing' in payload && 'marketId' in payload && !('yesPrice' in payload);
}

function buildFlatBaselineCharts(outcomes: PredictOutcomeItem[]): PredictTimeframeChartData[] {
  const topOutcomes = outcomes.slice(0, 3);

  const buildFlat = (): PredictChartSeriesPoint[] => {
    const startPt: PredictChartSeriesPoint = { x: 0 };
    const endPt: PredictChartSeriesPoint = { x: 1 };

    for (const outcome of topOutcomes) {
      startPt[outcome.id] = outcome.probabilityPercent;
      endPt[outcome.id] = outcome.probabilityPercent;
    }

    return [startPt, endPt];
  };

  return EVENT_TIMEFRAMES.map((timeframe) => ({
    timeframe,
    points: buildFlat(),
  }));
}

/**
 * Aligns real Polymarket Data API v2 historical probability series onto a unified
 * timestamp axis for the top-3 outcomes rendered in `PredictMultiLineChart`.
 */
export function buildLiveChartDataFromHistory(
  history: PredictMarketHistoryResponse,
  outcomes: readonly PredictOutcomeItem[],
): PredictTimeframeChartData | null {
  if (history.series.length === 0 || outcomes.length === 0) {
    return null;
  }

  const outcomeById = new Map<string, PredictOutcomeItem>();
  const outcomeByName = new Map<string, PredictOutcomeItem>();

  for (const outcome of outcomes) {
    outcomeById.set(outcome.id, outcome);

    if (outcome.marketId) {
      outcomeById.set(outcome.marketId, outcome);
    }

    outcomeByName.set(outcome.name.trim().toLowerCase(), outcome);
  }

  const matchedSeries: {
    readonly outcomeId: string;
    readonly currentPct: number;
    readonly points: readonly { readonly t: number; readonly p: number }[];
  }[] = [];

  for (const series of history.series) {
    const matched =
      outcomeById.get(series.marketId) ??
      outcomeByName.get(series.name.trim().toLowerCase());

    if (matched !== undefined && series.points.length >= 2) {
      matchedSeries.push({
        outcomeId: matched.id,
        currentPct: matched.probabilityPercent,
        points: series.points,
      });
    }
  }

  if (matchedSeries.length === 0) {
    return null;
  }

  // Backfill any top-3 legend outcome missing from upstream history so every legend dot draws a line.
  const topThreeOutcomes = outcomes.slice(0, 3);
  const matchedIds = new Set(matchedSeries.map((item) => item.outcomeId));

  // Collect all unique timestamps in ascending order and forward-fill each series.
  const timestampSet = new Set<number>();

  for (const item of matchedSeries) {
    for (const pt of item.points) {
      timestampSet.add(pt.t);
    }
  }

  const timestamps = Array.from(timestampSet).sort((a, b) => a - b);

  if (timestamps.length < 2) {
    return null;
  }

  const firstTs = timestamps[0];
  const lastTs = timestamps[timestamps.length - 1];

  for (const outcome of topThreeOutcomes) {
    if (!matchedIds.has(outcome.id)) {
      matchedSeries.push({
        outcomeId: outcome.id,
        currentPct: outcome.probabilityPercent,
        points: [
          { t: firstTs, p: outcome.probabilityPercent },
          { t: lastTs, p: outcome.probabilityPercent },
        ],
      });
    }
  }

  const cursors = matchedSeries.map(() => 0);
  const lastValues = matchedSeries.map((item) => item.points[0]?.p ?? item.currentPct);
  const points: PredictChartSeriesPoint[] = [];

  for (let i = 0; i < timestamps.length; i += 1) {
    const ts = timestamps[i];
    const point: PredictChartSeriesPoint = { x: ts };

    for (let sIdx = 0; sIdx < matchedSeries.length; sIdx += 1) {
      const s = matchedSeries[sIdx];
      let c = cursors[sIdx];

      while (c + 1 < s.points.length && s.points[c + 1].t <= ts) {
        c += 1;
      }

      cursors[sIdx] = c;

      if (s.points[c].t <= ts) {
        lastValues[sIdx] = s.points[c].p;
      }

      point[s.outcomeId] = lastValues[sIdx];
    }

    points.push(point);
  }

  // Append final live anchor so each line connects smoothly to its glowing right-edge label.
  const anchorPoint: PredictChartSeriesPoint = { x: lastTs + 1 };

  for (const s of matchedSeries) {
    anchorPoint[s.outcomeId] = s.currentPct;
  }

  points.push(anchorPoint);

  return {
    timeframe: history.timeframe,
    points,
  };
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
  const rawBuyYes = child.pricing?.buyYesPriceUsd;
  const rawSellYes = child.pricing?.sellYesPriceUsd;
  const rawBuyNo = child.pricing?.buyNoPriceUsd;

  let buyYesPrice: number;
  let midYesPrice: number;

  if (child.result === 'yes') {
    buyYesPrice = 1;
    midYesPrice = 1;
  } else if (child.result === 'no') {
    buyYesPrice = 0;
    midYesPrice = 0;
  } else if (rawBuyYes !== null && rawBuyYes !== undefined && Number.isFinite(Number(rawBuyYes))) {
    buyYesPrice = Math.max(0, Math.min(1, Number(rawBuyYes) / 1_000_000));

    const sellYesPrice =
      rawSellYes !== null &&
      rawSellYes !== undefined &&
      Number.isFinite(Number(rawSellYes)) &&
      Number(rawSellYes) > 0
        ? Math.max(0, Math.min(1, Number(rawSellYes) / 1_000_000))
        : undefined;

    midYesPrice =
      sellYesPrice !== undefined && sellYesPrice <= buyYesPrice
        ? (sellYesPrice + buyYesPrice) / 2
        : buyYesPrice;
  } else {
    buyYesPrice = 0.5;
    midYesPrice = 0.5;
  }

  let noPrice: number;

  if (rawBuyNo !== null && rawBuyNo !== undefined && Number.isFinite(Number(rawBuyNo))) {
    noPrice = Math.max(0, Math.min(1, Number(rawBuyNo) / 1_000_000));
  } else {
    noPrice = Math.max(0, Math.min(1, 1 - buyYesPrice));
  }

  const probPct = Number((midYesPrice * 100).toFixed(2));
  const roundedProb = probPct < 1 && probPct > 0 ? 0.5 : Math.round(probPct);
  const yesCents = Number((buyYesPrice * 100).toFixed(1));
  const noCents = Number((noPrice * 100).toFixed(1));
  const volumeUsd = child.pricing?.volume ?? 0;

  return {
    id: child.marketId,
    marketId: child.marketId,
    name: child.title,
    multiplier: buyYesPrice > 0 ? `${(1 / Math.max(0.01, buyYesPrice)).toFixed(1)}x` : '—',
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
    color: OUTCOME_COLORS[index % OUTCOME_COLORS.length] ?? '#A3E635',
    avatarLetter: child.title.slice(0, 1).toUpperCase(),
  };
}

function mapJupiterEventToExtendedDetail(
  event: JupiterPredictEventDto,
): ExtendedPredictMarketDetail {
  const nonCancelled = (event.markets ?? []).filter((m) => m.status !== 'cancelled');
  const openOnly = nonCancelled.filter((m) => m.status !== 'closed');
  const rawMarkets = openOnly.length > 0 ? openOnly : nonCancelled;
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
    charts: buildFlatBaselineCharts(mappedOutcomes),
    timeframes: EVENT_TIMEFRAMES,
    defaultTimeframe: 'ALL',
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
    charts: buildFlatBaselineCharts([outcome]),
    timeframes: EVENT_TIMEFRAMES,
    defaultTimeframe: 'ALL',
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
    providerLabel: 'Otaku Markets',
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
