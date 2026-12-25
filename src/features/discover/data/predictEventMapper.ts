import type {
  PredictCategory,
  PredictMarket,
  PredictOutcome,
} from '../domain/discoverTypes';

export interface JupiterOutcomeDto {
  id?: string;
  name?: string;
  title?: string;
  label?: string;
  price?: number | string;
  probability?: number | string;
}

export interface JupiterMarketPricingDto {
  buyYesPriceUsd?: number | string;
  buyNoPriceUsd?: number | string;
  sellYesPriceUsd?: number | string;
  sellNoPriceUsd?: number | string;
  volume?: number | string;
  volume24h?: number | string;
}

export interface JupiterMarketMetadataDto {
  title?: string;
  subtitle?: string;
  imageUrl?: string;
  closeTime?: string | number;
  rulesPrimary?: string;
  rulesSecondary?: string;
}

export interface JupiterMarketDto {
  marketId: string;
  title?: string;
  status?: string;
  isTeamMarket?: boolean;
  metadata?: JupiterMarketMetadataDto;
  pricing?: JupiterMarketPricingDto;
  outcomes?: JupiterOutcomeDto[];
  volume?: number | string;
  volumeUsd?: number | string;
  closeTime?: string | number;
}

export interface JupiterEventMetadataDto {
  title?: string;
  subtitle?: string;
  imageUrl?: string;
  isLive?: boolean;
  closeTime?: string | number;
  series?: string;
}

export interface JupiterEventDto {
  eventId: string;
  isLive?: boolean;
  category?: string;
  subcategory?: string;
  provider?: string;
  source?: string;
  volumeUsd?: number | string;
  metadata?: JupiterEventMetadataDto;
  markets?: JupiterMarketDto[];
}

export interface PantaMarketDto {
  marketId: string;
  category?: string;
  title: string;
  description?: string;
  images?: string[];
  phase?: string;
  marketType?: string;
  startTime?: number | string;
  endTime?: number | string;
  resolutionTime?: number | string;
  region?: string;
  resolved?: boolean;
  status?: string;
  volumeUsdc?: string;
  campaignId?: string | null;
  createdByPartner?: boolean;
  yesPrice?: string | null;
  noPrice?: string | null;
  primaryYesPrice?: string | null;
  primaryNoPrice?: string | null;
  secondaryYesPrice?: string | null;
  secondaryNoPrice?: string | null;
}

export type PredictionEnvelope = {
  success?: boolean;
  data?:
    | {
        items?: PantaMarketDto[];
        data?: JupiterEventDto[];
      }
    | JupiterEventDto[];
  items?: PantaMarketDto[];
};

type FormattedUsdResult = {
  formatted?: string;
  numericUsd?: number;
};

type SingleMarketResolution = {
  outcomes: PredictOutcome[];
  isTeamMarket: boolean;
};

const MICRO_USD_SCALE = 1_000_000;

const OUTCOME_COLORS = ['#22C55E', '#3B82F6', '#F59E0B', '#A855F7', '#EF4444'];

export function normalizePredictCategory(
  rawCategory?: string,
): Exclude<PredictCategory, 'All'> {
  if (!rawCategory) return 'Crypto';

  switch (rawCategory.trim().toLowerCase()) {
    case 'politics':
      return 'Politics';
    case 'crypto':
      return 'Crypto';
    case 'sports':
      return 'Sports';
    case 'culture':
      return 'Culture';
    case 'esports':
      return 'Esports';
    case 'economics':
    case 'economy':
    case 'macro':
      return 'Economics';
    case 'tech':
    case 'technology':
    case 'ai':
      return 'Tech';
    case 'finance':
    case 'markets':
    case 'stocks':
      return 'Finance';
    case 'weather':
    case 'climate':
      return 'Weather';
    case 'mentions':
      return 'Mentions';
    default:
      return 'Crypto';
  }
}

export function priceToPercent(
  rawPrice: number | string | null | undefined,
  fallbackPercent = 50,
): number {
  if (rawPrice === undefined || rawPrice === null || rawPrice === '') {
    return fallbackPercent;
  }

  const numeric = Number(rawPrice);

  if (!Number.isFinite(numeric) || numeric < 0) {
    return fallbackPercent;
  }

  const pct =
    numeric <= 1
      ? Math.round(numeric * 100)
      : Math.round((numeric / MICRO_USD_SCALE) * 100);

  return Math.max(1, Math.min(99, pct));
}

export function formatCompactUsd(
  rawValue: number | string | null | undefined,
): FormattedUsdResult {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return {};
  }

  const numeric = Number(rawValue);

  if (!Number.isFinite(numeric) || numeric < 0) {
    return {};
  }

  if (numeric === 0) {
    return { formatted: '$0.0M', numericUsd: 0 };
  }

  if (numeric >= 1_000_000) {
    return {
      formatted: `$${(numeric / 1_000_000).toFixed(2)}M`,
      numericUsd: numeric,
    };
  }

  if (numeric >= 1_000) {
    return {
      formatted: `$${(numeric / 1_000).toFixed(1)}K`,
      numericUsd: numeric,
    };
  }

  return {
    formatted: `$${Math.round(numeric).toLocaleString()}`,
    numericUsd: numeric,
  };
}

export function formatCloseDate(raw?: string | number): string {
  if (raw === undefined || raw === null || raw === '') return 'Open';

  const numeric = Number(raw);

  const date =
    Number.isFinite(numeric) && numeric > 0
      ? new Date(numeric > 1e12 ? numeric : numeric * 1000)
      : new Date(raw);

  if (Number.isNaN(date.getTime())) return 'Open';

  const month = date.toLocaleString('en-US', { month: 'short' });
  const day = date.getDate();

  return `${month} ${day}`;
}

function parseTeamNamesFromTitle(title: string): [string, string] | null {
  const withoutPrefix = title.includes(':')
    ? title.slice(title.indexOf(':') + 1).trim()
    : title;

  const cleaned = withoutPrefix.replace(/\([^)]*\)/g, '').split(' - ')[0]?.trim() ?? '';
  const match = cleaned.match(/^(.+?)\s+vs\.?\s+(.+)$/i);

  if (!match) return null;

  const teamA = match[1]?.trim();
  const teamB = match[2]?.trim();

  if (!teamA || !teamB) return null;

  return [teamA, teamB];
}

function sumMarketsVolume(markets: JupiterMarketDto[]): number | undefined {
  let total = 0;
  let hasAny = false;

  for (const market of markets) {
    const raw = market.volumeUsd ?? market.pricing?.volume ?? market.volume;
    const numeric = Number(raw);

    if (Number.isFinite(numeric) && numeric > 0) {
      total += numeric;
      hasAny = true;
    }
  }

  return hasAny ? total : undefined;
}

function resolveMidpointYesPercent(pricing?: JupiterMarketPricingDto): number {
  const buyRaw = pricing?.buyYesPriceUsd;
  const sellRaw = pricing?.sellYesPriceUsd;

  if (buyRaw === undefined || buyRaw === null || buyRaw === '') {
    return 50;
  }

  const buyNum = Number(buyRaw);

  if (!Number.isFinite(buyNum) || buyNum < 0) {
    return 50;
  }

  const buyProb = buyNum <= 1 ? buyNum : buyNum / MICRO_USD_SCALE;

  if (sellRaw !== undefined && sellRaw !== null && sellRaw !== '') {
    const sellNum = Number(sellRaw);

    if (Number.isFinite(sellNum) && sellNum > 0) {
      const sellProb = sellNum <= 1 ? sellNum : sellNum / MICRO_USD_SCALE;

      if (sellProb <= buyProb) {
        return priceToPercent((sellProb + buyProb) / 2, 50);
      }
    }
  }

  return priceToPercent(buyProb, 50);
}

function buildMultiMarketOutcomes(markets: JupiterMarketDto[]): PredictOutcome[] {
  return [...markets]
    .map((market, index) => {
      const yesProb = resolveMidpointYesPercent(market.pricing);
      const askCents = priceToPercent(market.pricing?.buyYesPriceUsd, yesProb);
      const noProb = priceToPercent(market.pricing?.buyNoPriceUsd, 100 - yesProb);

      const label =
        market.metadata?.subtitle ??
        market.metadata?.title ??
        market.title ??
        `Outcome ${index + 1}`;

      return {
        id: market.marketId,
        marketId: market.marketId,
        name: label,
        probabilityPercent: yesProb,
        noPricePercent: noProb,
        priceCents: askCents,
        iconLetter: label.charAt(0).toUpperCase() || 'O',
        iconBgColor: OUTCOME_COLORS[index % OUTCOME_COLORS.length],
      };
    })
    .sort((a, b) => b.probabilityPercent - a.probabilityPercent);
}

function buildSingleMarketOutcomes(
  market: JupiterMarketDto,
  eventTitle: string,
): SingleMarketResolution {
  const yesProb = priceToPercent(market.pricing?.buyYesPriceUsd, 50);
  const noProb = priceToPercent(market.pricing?.buyNoPriceUsd, 100 - yesProb);
  const isTeam = Boolean(market.isTeamMarket);

  if (market.outcomes && market.outcomes.length >= 2) {
    const first = market.outcomes[0];
    const second = market.outcomes[1];
    const firstName = first?.name ?? first?.title ?? first?.label ?? 'Yes';
    const secondName = second?.name ?? second?.title ?? second?.label ?? 'No';
    const firstProb = priceToPercent(first?.price ?? first?.probability, yesProb);
    const secondProb = priceToPercent(second?.price ?? second?.probability, noProb);

    return {
      isTeamMarket: isTeam,
      outcomes: [
        {
          id: first?.id ?? `${market.marketId}-a`,
          marketId: market.marketId,
          name: firstName,
          probabilityPercent: firstProb,
          noPricePercent: secondProb,
          priceCents: firstProb,
          iconLetter: firstName.charAt(0).toUpperCase(),
          iconBgColor: '#27C840',
        },
        {
          id: second?.id ?? `${market.marketId}-b`,
          marketId: market.marketId,
          name: secondName,
          probabilityPercent: secondProb,
          noPricePercent: firstProb,
          priceCents: secondProb,
          iconLetter: secondName.charAt(0).toUpperCase(),
          iconBgColor: '#EF4444',
        },
      ],
    };
  }

  if (isTeam) {
    const teams = parseTeamNamesFromTitle(eventTitle);
    const teamA = teams?.[0] ?? 'Team A';
    const teamB = teams?.[1] ?? 'Team B';

    return {
      isTeamMarket: true,
      outcomes: [
        {
          id: `${market.marketId}-team-a`,
          marketId: market.marketId,
          name: teamA,
          probabilityPercent: yesProb,
          noPricePercent: noProb,
          priceCents: yesProb,
          iconLetter: teamA.slice(0, 2).toUpperCase(),
          iconBgColor: '#52525B',
        },
        {
          id: `${market.marketId}-team-b`,
          marketId: market.marketId,
          name: teamB,
          probabilityPercent: noProb,
          noPricePercent: yesProb,
          priceCents: noProb,
          iconLetter: teamB.slice(0, 2).toUpperCase(),
          iconBgColor: '#DC2626',
        },
      ],
    };
  }

  return {
    isTeamMarket: false,
    outcomes: [
      {
        id: `${market.marketId}-yes`,
        marketId: market.marketId,
        name: 'Yes',
        probabilityPercent: yesProb,
        noPricePercent: noProb,
        priceCents: yesProb,
        iconLetter: 'Y',
        iconBgColor: '#27C840',
      },
      {
        id: `${market.marketId}-no`,
        marketId: market.marketId,
        name: 'No',
        probabilityPercent: noProb,
        noPricePercent: yesProb,
        priceCents: noProb,
        iconLetter: 'N',
        iconBgColor: '#EF4444',
      },
    ],
  };
}

export function mapJupiterEventToPredict(event: JupiterEventDto): PredictMarket {
  const nonCancelled = (event.markets ?? []).filter((m) => m.status !== 'cancelled');
  const openOnly = nonCancelled.filter((m) => m.status !== 'closed');
  const markets = openOnly.length > 0 ? openOnly : nonCancelled;
  const primaryMarket = markets[0];

  const title =
    event.metadata?.title ??
    primaryMarket?.metadata?.title ??
    primaryMarket?.title ??
    event.eventId;

  const isMultiMarket = markets.length > 1;

  const resolved = isMultiMarket
    ? { outcomes: buildMultiMarketOutcomes(markets), isTeamMarket: false }
    : primaryMarket
      ? buildSingleMarketOutcomes(primaryMarket, title)
      : {
          isTeamMarket: false,
          outcomes: [
            {
              id: `${event.eventId}-yes`,
              marketId: event.eventId,
              name: 'Yes',
              probabilityPercent: 50,
              noPricePercent: 50,
              priceCents: 50,
              iconLetter: 'Y',
              iconBgColor: '#27C840',
            },
            {
              id: `${event.eventId}-no`,
              marketId: event.eventId,
              name: 'No',
              probabilityPercent: 50,
              noPricePercent: 50,
              priceCents: 50,
              iconLetter: 'N',
              iconBgColor: '#EF4444',
            },
          ],
        };

  const volumeSource = event.volumeUsd ?? sumMarketsVolume(markets);
  const { formatted: volumeUsd, numericUsd: volumeRawUsd } = formatCompactUsd(volumeSource);
  // Always navigate with eventId so the detail screen opens the full event with all outcomes & header image.
  const targetId = event.eventId || primaryMarket?.marketId || '';
  const isLive = Boolean(event.isLive ?? event.metadata?.isLive);

  const resolvedImageUrl = [
    event.metadata?.imageUrl,
    primaryMarket?.metadata?.imageUrl,
  ].find((url): url is string => url !== undefined && url.trim().length > 0);

  return {
    id: targetId,
    title,
    category: normalizePredictCategory(event.category),
    expiryDate: formatCloseDate(
      event.metadata?.closeTime ?? primaryMarket?.closeTime ?? primaryMarket?.metadata?.closeTime,
    ),
    url: `https://jup.ag/prediction/${event.eventId}`,
    outcomes: resolved.outcomes,
    volumeUsd,
    volumeRawUsd,
    imageUrl: resolvedImageUrl,
    provider: event.provider ?? event.source ?? 'Jupiter',
    isLive,
    isTeamMarket: resolved.isTeamMarket,
    outcomesCount: resolved.outcomes.length,
    cadenceLabel: event.metadata?.series,
    liveSubtitle: volumeUsd ? `Vol ${volumeUsd}` : undefined,
  };
}

export function mapPantaMarketToPredict(item: PantaMarketDto): PredictMarket {
  const yesProb = priceToPercent(item.yesPrice ?? item.primaryYesPrice, 50);
  const noProb = 100 - yesProb;
  const { formatted: volumeUsd, numericUsd: volumeRawUsd } = formatCompactUsd(item.volumeUsdc);

  return {
    id: item.marketId,
    title: item.title,
    category: normalizePredictCategory(item.category),
    expiryDate: formatCloseDate(item.resolutionTime ?? item.endTime),
    url: `https://panta.xyz/market/${item.marketId}`,
    volumeUsd,
    volumeRawUsd,
    provider: 'Jupiter',
    isLive: item.status === 'live',
    outcomesCount: 2,
    outcomes: [
      {
        id: `${item.marketId}-yes`,
        marketId: item.marketId,
        name: 'Yes',
        probabilityPercent: yesProb,
        noPricePercent: noProb,
        priceCents: yesProb,
        iconLetter: 'Y',
        iconBgColor: '#27C840',
      },
      {
        id: `${item.marketId}-no`,
        marketId: item.marketId,
        name: 'No',
        probabilityPercent: noProb,
        noPricePercent: yesProb,
        priceCents: noProb,
        iconLetter: 'N',
        iconBgColor: '#FF4B4B',
      },
    ],
  };
}

function hasTradableJupiterMarkets(event: JupiterEventDto): boolean {
  // Jupiter Prediction occasionally includes Polymarket "-more-markets" sports wrapper events
  // with `markets: []` whose child markets are not indexed on Jupiter (404 market_not_found).
  return !Array.isArray(event.markets) || event.markets.length > 0;
}

export function parsePredictionMarketsEnvelope(
  envelope: PredictionEnvelope,
): PredictMarket[] {
  const dataField = envelope.data;

  if (Array.isArray(dataField)) {
    return dataField.filter(hasTradableJupiterMarkets).map(mapJupiterEventToPredict);
  }

  if (dataField && Array.isArray(dataField.data)) {
    return dataField.data.filter(hasTradableJupiterMarkets).map(mapJupiterEventToPredict);
  }

  const legacyItems = dataField?.items ?? envelope.items;

  if (Array.isArray(legacyItems)) {
    return legacyItems.map(mapPantaMarketToPredict);
  }

  return [];
}
