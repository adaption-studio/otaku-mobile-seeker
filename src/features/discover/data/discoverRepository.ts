import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { ignoreResponse, parseJsonBody } from '@/services/api/json';
import type {
  DappCategory,
  DappSite,
  DappSortOption,
  DiscoverTab,
  DiscoverToken,
  PredictCategory,
  PredictMarket,
} from '../domain/discoverTypes';

function loadAsset<T>(loader: () => T): T | undefined {
  try {
    return loader();
  } catch {
    return undefined;
  }
}

const TOKEN_ICONS = {
  get sol() {
    return loadAsset(() => require('@/assets/home-screen/token/solana.png'));
  },
  get usdc() {
    return loadAsset(() => require('@/assets/home-screen/token/usdc-token.png'));
  },
  get otaku() {
    return loadAsset(() => require('@/assets/home-screen/token/otaku-token.png'));
  },
  get jup() {
    return loadAsset(() => require('@/assets/home-screen/token/jup-token.jpg'));
  },
  get cat() {
    return loadAsset(() => require('@/assets/home-screen/collectible/cat.jpg'));
  },
  get froggy() {
    return loadAsset(() => require('@/assets/home-screen/token/froggy-token.jpg'));
  },
  get random() {
    return loadAsset(() => require('@/assets/home-screen/token/random-token.png'));
  },
};

export const MOCK_DISCOVER_TOKENS: DiscoverToken[] = [
  {
    id: 'sol',
    name: 'Solana',
    ticker: '$SOL',
    icon: TOKEN_ICONS.sol,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 18500000,
    createdAt: 1700000000000,
  },
  {
    id: 'tick-usdc',
    name: 'Token Name',
    ticker: '$TICK',
    icon: TOKEN_ICONS.usdc,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 12400000,
    createdAt: 1705000000000,
  },
  {
    id: 'tick-otaku',
    name: 'Token Name',
    ticker: '$TICK',
    icon: TOKEN_ICONS.otaku,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 9600000,
    createdAt: 1710000000000,
  },
  {
    id: 'tick-jup',
    name: 'Token Name',
    ticker: '$TICK',
    icon: TOKEN_ICONS.jup,
    priceUsd: 0.045,
    priceChangePercent: -0.2,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 8100000,
    createdAt: 1715000000000,
  },
  {
    id: 'stick-cat',
    name: 'Token Name',
    ticker: '$STICK',
    icon: TOKEN_ICONS.cat,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 5300000,
    createdAt: 1720000000000,
  },
  {
    id: 'stick-froggy',
    name: 'Token Name',
    ticker: '$STICK',
    icon: TOKEN_ICONS.froggy,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 3900000,
    createdAt: 1725000000000,
  },
  {
    id: 'stick-gengar',
    name: 'Token Name',
    ticker: '$STICK',
    icon: TOKEN_ICONS.random,
    priceUsd: 0.045,
    priceChangePercent: 23.06,
    timeframe: '1h',
    marketCap: 580000,
    volume24h: 2100000,
    createdAt: 1730000000000,
  },
  {
    id: 'bonk',
    name: 'Bonk',
    ticker: '$BONK',
    icon: TOKEN_ICONS.random,
    priceUsd: 0.000024,
    priceChangePercent: 41.8,
    timeframe: '1h',
    marketCap: 1600000000,
    volume24h: 85000000,
    createdAt: 1731000000000,
  },
  {
    id: 'ray',
    name: 'Raydium',
    ticker: '$RAY',
    icon: TOKEN_ICONS.otaku,
    priceUsd: 1.84,
    priceChangePercent: 35.2,
    timeframe: '1h',
    marketCap: 480000000,
    volume24h: 42000000,
    createdAt: 1732000000000,
  },
  {
    id: 'drift',
    name: 'Drift Protocol',
    ticker: '$DRIFT',
    icon: TOKEN_ICONS.jup,
    priceUsd: 0.95,
    priceChangePercent: 28.4,
    timeframe: '1h',
    marketCap: 240000000,
    volume24h: 19000000,
    createdAt: 1733000000000,
  },
  {
    id: 'popcat',
    name: 'Popcat',
    ticker: '$POPCAT',
    icon: TOKEN_ICONS.cat,
    priceUsd: 1.12,
    priceChangePercent: 16.5,
    timeframe: '1h',
    marketCap: 1100000000,
    volume24h: 68000000,
    createdAt: 1734000000000,
  },
  {
    id: 'jto',
    name: 'Jito',
    ticker: '$JTO',
    icon: TOKEN_ICONS.sol,
    priceUsd: 2.45,
    priceChangePercent: 12.1,
    timeframe: '1h',
    marketCap: 310000000,
    volume24h: 27000000,
    createdAt: 1735000000000,
  },
];

export const MOCK_DAPPS: DappSite[] = [
  {
    id: 'jupiter',
    name: 'Jupiter',
    category: 'DeFi',
    url: 'https://jup.ag',
    rank: 1,
    icon: TOKEN_ICONS.jup,
    isSolanaNative: true,
  },
  {
    id: 'gmgn',
    name: 'GMGN',
    category: 'DeFi',
    url: 'https://gmgn.ai',
    rank: 2,
    icon: TOKEN_ICONS.froggy,
    isSolanaNative: true,
  },
  {
    id: 'pump-fun',
    name: 'pump.fun',
    category: 'DeFi',
    url: 'https://pump.fun',
    rank: 3,
    iconLetter: 'P',
    iconBgColor: '#10B981',
    isSolanaNative: true,
  },
  {
    id: 'sol-incinerator',
    name: 'Sol Incinerator',
    category: 'Tools',
    url: 'https://sol-incinerator.com',
    rank: 4,
    iconLetter: 'S',
    iconBgColor: '#059669',
    isSolanaNative: true,
  },
  {
    id: 'raydium',
    name: 'Raydium',
    category: 'DeFi',
    url: 'https://raydium.io',
    rank: 5,
    iconLetter: 'R',
    iconBgColor: '#6366F1',
    isSolanaNative: true,
  },
  {
    id: 'meteora',
    name: 'Meteora',
    category: 'DeFi',
    url: 'https://meteora.ag',
    rank: 6,
    iconLetter: 'M',
    iconBgColor: '#F59E0B',
    isSolanaNative: true,
  },
  {
    id: 'photon',
    name: 'Photon',
    category: 'DeFi',
    url: 'https://photon-sol.tinyastro.io',
    rank: 7,
    iconLetter: 'P',
    iconBgColor: '#3B82F6',
    isSolanaNative: true,
  },
  {
    id: 'dexscreener',
    name: 'DEX Screener',
    category: 'DeFi',
    url: 'https://dexscreener.com/solana',
    rank: 8,
    iconLetter: 'D',
    iconBgColor: '#374151',
    isSolanaNative: true,
  },
  {
    id: 'orca',
    name: 'Orca',
    category: 'DeFi',
    url: 'https://orca.so',
    rank: 9,
    iconLetter: 'O',
    iconBgColor: '#F59E0B',
    isSolanaNative: true,
  },
  {
    id: 'magic-eden',
    name: 'Magic Eden',
    category: 'Marketplace',
    url: 'https://magiceden.io',
    rank: 10,
    iconLetter: 'M',
    iconBgColor: '#EC4899',
    isSolanaNative: true,
  },
  {
    id: 'phantom-terminal',
    name: 'Phantom Terminal',
    category: 'Trading',
    url: 'https://terminal.phantom.app',
    rank: 11,
    iconLetter: 'P',
    iconBgColor: '#8B5CF6',
    isSolanaNative: true,
  },
  {
    id: 'kamino',
    name: 'Kamino Finance',
    category: 'DeFi',
    url: 'https://app.kamino.finance',
    rank: 12,
    iconLetter: 'K',
    iconBgColor: '#06B6D4',
    isSolanaNative: true,
  },
  {
    id: 'drift-trade',
    name: 'Drift Protocol',
    category: 'DeFi',
    url: 'https://app.drift.trade',
    rank: 13,
    iconLetter: 'D',
    iconBgColor: '#6366F1',
    isSolanaNative: true,
  },
  {
    id: 'tensor',
    name: 'Tensor',
    category: 'Marketplace',
    url: 'https://tensor.trade',
    rank: 14,
    iconLetter: 'T',
    iconBgColor: '#EF4444',
    isSolanaNative: true,
  },
];

export const MOCK_PREDICT_MARKETS: PredictMarket[] = [
  {
    id: 'senate-2026',
    title: '2026 Senate Control • 1 Feb 2027',
    category: 'Politics',
    expiryDate: '1 Feb 2027',
    url: 'https://polymarket.com/event/2026-senate-control',
    outcomes: [
      {
        id: 'senate-dem',
        name: 'Democrats',
        probabilityPercent: 62,
        iconLetter: 'D',
        iconBgColor: '#2563EB',
      },
      {
        id: 'senate-rep',
        name: 'Republicans',
        probabilityPercent: 39,
        iconLetter: 'R',
        iconBgColor: '#DC2626',
      },
    ],
  },
  {
    id: 'potus-2028',
    title: '2028 US Presidential Election Winner',
    category: 'Politics',
    expiryDate: '7 Nov 2028',
    url: 'https://polymarket.com/event/presidential-election-winner-2028',
    outcomes: [
      {
        id: 'vance-2028',
        name: 'J.D. Vance',
        probabilityPercent: 20,
        iconLetter: 'V',
        iconBgColor: '#9333EA',
      },
      {
        id: 'ossoff-2028',
        name: 'Jon Ossoff',
        probabilityPercent: 13,
        iconLetter: 'O',
        iconBgColor: '#2563EB',
      },
      {
        id: 'aoc-2028',
        name: 'Alexandria Ocasio-Cortez',
        probabilityPercent: 11,
        iconLetter: 'A',
        iconBgColor: '#EC4899',
      },
      {
        id: 'newsom-2028',
        name: 'Gavin Newsom',
        probabilityPercent: 9,
        iconLetter: 'N',
        iconBgColor: '#3B82F6',
      },
      {
        id: 'buttigieg-2028',
        name: 'Pete Buttigieg',
        probabilityPercent: 8,
        iconLetter: 'B',
        iconBgColor: '#06B6D4',
      },
      {
        id: 'desantis-2028',
        name: 'Ron DeSantis',
        probabilityPercent: 7,
        iconLetter: 'D',
        iconBgColor: '#DC2626',
      },
      {
        id: 'shapiro-2028',
        name: 'Josh Shapiro',
        probabilityPercent: 6,
        iconLetter: 'S',
        iconBgColor: '#10B981',
      },
      {
        id: 'whitmer-2028',
        name: 'Gretchen Whitmer',
        probabilityPercent: 5,
        iconLetter: 'W',
        iconBgColor: '#F59E0B',
      },
    ],
  },
  {
    id: 'rep-nominee-2028',
    title: '2028 Republican Presidential Nominee',
    category: 'Politics',
    expiryDate: '15 Jul 2028',
    url: 'https://polymarket.com/event/republican-presidential-nominee-2028',
    outcomes: [
      {
        id: 'vance-nominee',
        name: 'J.D. Vance',
        probabilityPercent: 42,
        iconLetter: 'V',
        iconBgColor: '#DC2626',
      },
      {
        id: 'rubio-nominee',
        name: 'Marco Rubio',
        probabilityPercent: 18,
        iconLetter: 'R',
        iconBgColor: '#EA580C',
      },
      {
        id: 'haley-nominee',
        name: 'Nikki Haley',
        probabilityPercent: 14,
        iconLetter: 'H',
        iconBgColor: '#D97706',
      },
      {
        id: 'desantis-nominee',
        name: 'Ron DeSantis',
        probabilityPercent: 12,
        iconLetter: 'D',
        iconBgColor: '#9333EA',
      },
    ],
  },
  {
    id: 'sol-flip-eth-2026',
    title: 'Solana Flips Ethereum Market Cap in 2026',
    category: 'Crypto',
    expiryDate: '31 Dec 2026',
    url: 'https://polymarket.com/event/solana-flips-ethereum-in-2026',
    outcomes: [
      {
        id: 'sol-flip-yes',
        name: 'Yes',
        probabilityPercent: 35,
        iconLetter: 'Y',
        iconBgColor: '#14F195',
      },
      {
        id: 'sol-flip-no',
        name: 'No',
        probabilityPercent: 65,
        iconLetter: 'N',
        iconBgColor: '#627EEA',
      },
    ],
  },
  {
    id: 'btc-150k-2026',
    title: 'Bitcoin Reaches $150,000 in 2026',
    category: 'Crypto',
    expiryDate: '31 Dec 2026',
    url: 'https://polymarket.com/event/bitcoin-150k-in-2026',
    outcomes: [
      {
        id: 'btc-150k-yes',
        name: 'Yes',
        probabilityPercent: 58,
        iconLetter: 'Y',
        iconBgColor: '#F7931A',
      },
      {
        id: 'btc-150k-no',
        name: 'No',
        probabilityPercent: 42,
        iconLetter: 'N',
        iconBgColor: '#475569',
      },
    ],
  },
  {
    id: 'fifa-2026',
    title: 'FIFA World Cup 2026 Winner',
    category: 'Sports',
    expiryDate: '19 Jul 2026',
    url: 'https://polymarket.com/event/fifa-world-cup-2026-winner',
    outcomes: [
      {
        id: 'spain-fifa',
        name: 'Spain',
        probabilityPercent: 22,
        iconLetter: 'E',
        iconBgColor: '#EF4444',
      },
      {
        id: 'france-fifa',
        name: 'France',
        probabilityPercent: 19,
        iconLetter: 'F',
        iconBgColor: '#3B82F6',
      },
      {
        id: 'brazil-fifa',
        name: 'Brazil',
        probabilityPercent: 16,
        iconLetter: 'B',
        iconBgColor: '#EAB308',
      },
      {
        id: 'argentina-fifa',
        name: 'Argentina',
        probabilityPercent: 15,
        iconLetter: 'A',
        iconBgColor: '#06B6D4',
      },
    ],
  },
];

export const discoverRepository = {
  getTokens(tab: DiscoverTab = 'trending'): DiscoverToken[] {
    const tokens = [...MOCK_DISCOVER_TOKENS];

    switch (tab) {
      case 'top_gainers':
        return tokens.sort((a, b) => b.priceChangePercent - a.priceChangePercent);
      case 'volume':
        return tokens.sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0));
      case 'new':
        return tokens.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
      case 'trending':
      default:
        return tokens;
    }
  },

  getDapps(category: DappCategory = 'All', sort: DappSortOption = 'rank'): DappSite[] {
    const filtered = category === 'All'
      ? [...MOCK_DAPPS]
      : MOCK_DAPPS.filter((dapp) => dapp.category === category);

    if (sort === 'name') {
      return filtered.sort((a, b) => a.name.localeCompare(b.name));
    }

    return filtered.sort((a, b) => a.rank - b.rank);
  },

  getPredictMarkets(category: PredictCategory = 'All'): PredictMarket[] {
    if (category === 'All') {
      return [...MOCK_PREDICT_MARKETS];
    }

    return MOCK_PREDICT_MARKETS.filter((market) => market.category === category);
  },

  async fetchExploreDapps(category: DappCategory = 'All'): Promise<DappSite[]> {
    try {
      const query = category === 'All' ? undefined : { category: category.toLowerCase() };

      const envelope = await apiClient.request<ExploreFeedEnvelope, undefined>({
        method: 'GET',
        path: Endpoints.dapps.explore,
        query,
        auth: false,
        parse: parseJsonBody<ExploreFeedEnvelope>,
      });

      if (!envelope.success || !Array.isArray(envelope.sections) || envelope.sections.length === 0) {
        return this.getDapps(category);
      }

      const seenIds = new Set<string>();
      const sites: DappSite[] = [];

      for (const section of envelope.sections) {
        if (!Array.isArray(section.dapps)) {
          continue;
        }

        for (const item of section.dapps) {
          if (seenIds.has(item.id)) {
            continue;
          }

          seenIds.add(item.id);
          sites.push(mapExploreDappToSite(item, sites.length + 1));
        }
      }

      if (sites.length === 0) {
        return this.getDapps(category);
      }

      return sites;
    } catch (err: unknown) {
      console.warn(
        '[discoverRepository] Failed to fetch explore feed from backend, using curated fallback:',
        err instanceof Error ? err.message : String(err)
      );

      return this.getDapps(category);
    }
  },

  async fetchPredictionMarkets(category: PredictCategory = 'All'): Promise<PredictMarket[]> {
    try {
      const query = category === 'All' ? undefined : { category: category.toLowerCase() };

      const envelope = await apiClient.request<PantaMarketsEnvelope, undefined>({
        method: 'GET',
        path: Endpoints.prediction.markets,
        query,
        auth: true,
        parse: parseJsonBody<PantaMarketsEnvelope>,
      });

      const items = envelope.data?.items;

      if (!envelope.success || !Array.isArray(items) || items.length === 0) {
        return this.getPredictMarkets(category);
      }

      return items.map(mapPantaMarketToPredict);
    } catch (err: unknown) {
      console.warn(
        '[discoverRepository] Failed to fetch Panta markets from backend, using curated fallback:',
        err instanceof Error ? err.message : String(err)
      );

      return this.getPredictMarkets(category);
    }
  },

  async recordDappVisit(dappId?: string, url?: string): Promise<void> {
    try {
      await apiClient.request<void, { dapp_id?: string; url?: string }>({
        method: 'POST',
        path: Endpoints.dapps.visit,
        body: { dapp_id: dappId, url },
        auth: false,
        retry: false,
        parse: ignoreResponse,
      });
    } catch (err: unknown) {
      console.warn(
        '[discoverRepository] Failed to record dapp visit:',
        err instanceof Error ? err.message : String(err)
      );
    }
  },
};

interface ExploreDappDto {
  id: string;
  name: string;
  description: string | null;
  url: string;
  icon: string | null;
  category: string;
  tags?: string[];
  isVerified?: boolean;
  visits24h?: number;
  visits7d?: number;
  visits30d?: number;
  rank?: number;
}

interface ExploreSectionDto {
  type: 'preferred' | 'country' | 'continental' | 'global';
  label: string;
  dapps: ExploreDappDto[];
}

interface ExploreFeedEnvelope {
  success: boolean;
  country?: string;
  sections?: ExploreSectionDto[];
}

interface PantaMarketDto {
  marketId: string;
  category: string;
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

interface PantaMarketsEnvelope {
  success: boolean;
  data?: {
    items?: PantaMarketDto[];
    nextCursor?: string | null;
    disclaimer?: string;
  };
}

function normalizeBackendDappCategory(cat?: string | null): Exclude<DappCategory, 'All'> {
  if (!cat) {
    return 'DeFi';
  }

  const lower = cat.toLowerCase();

  if (lower.includes('dex') || lower.includes('exchange') || lower.includes('trade')) {
    return 'Trading';
  }

  if (lower.includes('nft') || lower.includes('marketplace')) {
    return 'Marketplace';
  }

  if (lower.includes('tool') || lower.includes('infra') || lower.includes('bridge') || lower.includes('burn')) {
    return 'Tools';
  }

  return 'DeFi';
}

function normalizePantaCategory(cat?: string | null): Exclude<PredictCategory, 'All'> {
  if (!cat) {
    return 'Crypto';
  }

  const lower = cat.toLowerCase();

  if (lower.includes('politic')) {
    return 'Politics';
  }

  if (lower.includes('sport')) {
    return 'Sports';
  }

  if (lower.includes('cultur') || lower.includes('entert') || lower.includes('pop')) {
    return 'Culture';
  }

  return 'Crypto';
}

function formatPantaDate(timestamp?: number | string): string {
  if (!timestamp) {
    return 'Active';
  }

  try {
    const num = Number(timestamp);

    const date = Number.isFinite(num) && num > 0
      ? new Date(num > 1e11 ? num : num * 1000)
      : new Date(timestamp);

    if (!isNaN(date.getTime())) {
      const day = date.getDate();
      const month = date.toLocaleString('en-US', { month: 'short' });
      const year = date.getFullYear();

      return `${day} ${month} ${year}`;
    }
  } catch {
    // Keep fallback
  }

  return 'Active';
}

function mapExploreDappToSite(item: ExploreDappDto, fallbackRank: number): DappSite {
  return {
    id: item.id,
    name: item.name,
    category: normalizeBackendDappCategory(item.category),
    description: item.description ?? undefined,
    icon: item.icon ? { uri: item.icon } : undefined,
    iconLetter: item.name.length > 0 ? item.name[0] : 'D',
    url: item.url,
    rank: item.rank && item.rank > 0 ? item.rank : fallbackRank,
    isSolanaNative: true,
  };
}

function mapPantaMarketToPredict(item: PantaMarketDto): PredictMarket {
  const rawYesPrice = item.yesPrice ?? item.primaryYesPrice ?? '0.50';
  const parsedYes = Number(rawYesPrice);

  const yesProb = Number.isFinite(parsedYes)
    ? Math.max(1, Math.min(99, Math.round(parsedYes * 100)))
    : 50;

  const noProb = 100 - yesProb;

  return {
    id: item.marketId,
    title: item.title,
    category: normalizePantaCategory(item.category),
    expiryDate: formatPantaDate(item.resolutionTime || item.endTime),
    url: `https://panta.xyz/market/${item.marketId}`,
    volumeUsd: item.volumeUsdc ? `$${Math.round(Number(item.volumeUsdc)).toLocaleString()}` : undefined,
    outcomes: [
      {
        id: `${item.marketId}-yes`,
        name: 'Yes',
        probabilityPercent: yesProb,
        iconLetter: 'Y',
        iconBgColor: '#27C840',
      },
      {
        id: `${item.marketId}-no`,
        name: 'No',
        probabilityPercent: noProb,
        iconLetter: 'N',
        iconBgColor: '#FF4B4B',
      },
    ],
  };
}
