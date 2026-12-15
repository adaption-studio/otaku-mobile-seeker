import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';
import { tokenBookmarksService } from '@/services/token/tokenBookmarksService';
import { normalizeTokenDisplayName } from '@/shared/tokens/displayName';
import OtakuMarketWidget from './OtakuMarketWidget';
import { widgetPreferences } from './widgetPreferences';
import type {
  OtakuMarketWidgetProps,
  WidgetMarketSource,
  WidgetThemePreference,
  WidgetTokenRow,
} from './widgetTypes';

const MAX_WIDGET_ROWS = 5;

const SAFE_TOKEN_ID_REGEX = /^[a-zA-Z0-9._-]{1,128}$/u;

type NumericField = number | string | undefined;

type RawMarketTokenDto = {
  id?: string;
  address?: string;
  mint?: string;
  name?: string;
  symbol?: string;
  price?: NumericField;
  priceUsd?: NumericField;
  priceChange24h?: NumericField;
  priceChangePercent?: NumericField;
  priceChange?: NumericField;
};

type MarketEnvelopeDto = {
  data?: RawMarketTokenDto[];
};

type WidgetSourceMetadata = {
  readonly title: string;
  readonly actionLabel: string;
  readonly actionUrl: string;
  readonly emptyTitle: string;
  readonly emptySubtitle: string;
};

export type WidgetCandidateToken = {
  readonly id: string;
  readonly symbol: string;
  readonly name: string;
  readonly priceUsd: number;
  readonly priceChangePercent: number;
};

function toFiniteNumber(value: NumericField): number {
  if (value === undefined) {
    return 0;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatWidgetPrice(priceUsd: number): string {
  const safe = Number.isFinite(priceUsd) && priceUsd >= 0 ? priceUsd : 0;

  if (safe >= 1000) {
    return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  if (safe >= 1) {
    return `$${safe.toFixed(2)}`;
  }

  if (safe >= 0.01) {
    return `$${safe.toFixed(4)}`;
  }

  if (safe > 0) {
    return `$${safe.toFixed(6)}`;
  }

  return '$0.00';
}

export function formatWidgetChange(changePercent: number): string {
  const safe = Number.isFinite(changePercent) ? changePercent : 0;
  const sign = safe >= 0 ? '+' : '';

  return `${sign}${safe.toFixed(2)}%`;
}

export function buildTokenDeepLink(tokenId: string): string {
  const trimmed = tokenId.trim();

  if (!SAFE_TOKEN_ID_REGEX.test(trimmed)) {
    return 'otakufinance://discover';
  }

  return `otakufinance://token/${encodeURIComponent(trimmed)}`;
}

function getSourceMetadata(source: WidgetMarketSource): WidgetSourceMetadata {
  switch (source) {
    case 'bookmarked':
      return {
        title: 'Bookmarked',
        actionLabel: '+ Add',
        actionUrl: 'otakufinance://discover',
        emptyTitle: 'No bookmarked tokens',
        emptySubtitle: 'Tap the star on any token in Otaku to pin it here.',
      };
    case 'stocks':
      return {
        title: 'Top Stocks',
        actionLabel: 'Explore',
        actionUrl: 'otakufinance://discover',
        emptyTitle: 'Stocks unavailable',
        emptySubtitle: 'Open Otaku to refresh live stock prices.',
      };
    case 'memes':
      return {
        title: 'Top Memes',
        actionLabel: 'Explore',
        actionUrl: 'otakufinance://discover',
        emptyTitle: 'Memes unavailable',
        emptySubtitle: 'Open Otaku to refresh trending memes.',
      };
  }
}

export function buildWidgetSnapshotProps(params: {
  source: WidgetMarketSource;
  themeMode: WidgetThemePreference;
  tokens: readonly WidgetCandidateToken[];
}): OtakuMarketWidgetProps {
  const meta = getSourceMetadata(params.source);

  const items: WidgetTokenRow[] = params.tokens.slice(0, MAX_WIDGET_ROWS).map((token) => {
    const cleanSymbol = token.symbol.replace(/^\$/u, '').trim().slice(0, 12) || 'TOKEN';
    const cleanName = normalizeTokenDisplayName(token.name).slice(0, 26) || cleanSymbol;
    const change = Number.isFinite(token.priceChangePercent) ? token.priceChangePercent : 0;

    return {
      id: token.id,
      symbol: cleanSymbol,
      name: cleanName,
      priceText: formatWidgetPrice(token.priceUsd),
      changeText: formatWidgetChange(change),
      isPositive: change >= 0,
      deepLink: buildTokenDeepLink(token.id),
    };
  });

  return {
    title: meta.title,
    themeMode: params.themeMode,
    actionLabel: meta.actionLabel,
    actionUrl: meta.actionUrl,
    emptyTitle: meta.emptyTitle,
    emptySubtitle: meta.emptySubtitle,
    items,
  };
}

function mapRawToken(raw: RawMarketTokenDto): WidgetCandidateToken | null {
  const id = (raw.address ?? raw.mint ?? raw.id ?? '').trim();

  if (id.length === 0) {
    return null;
  }

  const symbol = (raw.symbol ?? '').trim() || id.slice(0, 6);
  const name = (raw.name ?? symbol).trim();
  const priceUsd = toFiniteNumber(raw.priceUsd ?? raw.price);

  const priceChangePercent = toFiniteNumber(
    raw.priceChangePercent ?? raw.priceChange24h ?? raw.priceChange,
  );

  return {
    id,
    symbol,
    name,
    priceUsd,
    priceChangePercent,
  };
}

async function fetchTokensForSource(source: WidgetMarketSource): Promise<WidgetCandidateToken[]> {
  if (source === 'bookmarked') {
    return tokenBookmarksService.getBookmarks().map((item) => ({
      id: item.id,
      symbol: item.ticker,
      name: item.name,
      priceUsd: item.priceUsd,
      priceChangePercent: item.priceChangePercent,
    }));
  }

  const path = source === 'stocks' ? Endpoints.market.stocks : Endpoints.market.trending;

  const envelope = await apiClient.request<MarketEnvelopeDto, undefined>({
    method: 'GET',
    path,
    query: { limit: MAX_WIDGET_ROWS },
    auth: true,
    parse: parseJsonBody<MarketEnvelopeDto>,
  });

  const rows = Array.isArray(envelope.data) ? envelope.data : [];
  const mapped: WidgetCandidateToken[] = [];

  for (const item of rows) {
    const candidate = mapRawToken(item);

    if (candidate !== null) {
      mapped.push(candidate);
    }

    if (mapped.length >= MAX_WIDGET_ROWS) {
      break;
    }
  }

  return mapped;
}

let inFlightSync: Promise<void> | null = null;

export const widgetSyncService = {
  async syncWidget(): Promise<void> {
    if (inFlightSync !== null) {
      return inFlightSync;
    }

    inFlightSync = (async () => {
      const source = widgetPreferences.getSource();
      const themeMode = widgetPreferences.getTheme();

      let tokens: WidgetCandidateToken[] = [];

      try {
        tokens = await fetchTokensForSource(source);
      } catch (cause: unknown) {
        console.warn('[widgetSyncService] Failed to fetch widget tokens:', cause);

        if (source === 'bookmarked') {
          tokens = tokenBookmarksService.getBookmarks().map((item) => ({
            id: item.id,
            symbol: item.ticker,
            name: item.name,
            priceUsd: item.priceUsd,
            priceChangePercent: item.priceChangePercent,
          }));
        }
      }

      const snapshot = buildWidgetSnapshotProps({
        source,
        themeMode,
        tokens,
      });

      try {
        OtakuMarketWidget.updateSnapshot(snapshot);
      } catch (cause: unknown) {
        console.warn('[widgetSyncService] Failed to push widget snapshot:', cause);
      }
    })().finally(() => {
      inFlightSync = null;
    });

    return inFlightSync;
  },
};
