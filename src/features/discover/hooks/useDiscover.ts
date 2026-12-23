import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { tokenBookmarksService } from '@/services/token/tokenBookmarksService';
import { discoverRepository } from '../data/discoverRepository';
import { filterAndRankPerpMarkets } from '../data/perpMarketMapper';
import type {
  DappCategory,
  DappSite,
  DiscoverPerpMarket,
  DiscoverSection,
  DiscoverTab,
  DiscoverToken,
  PredictCategory,
  PredictFeedResult,
  PredictMarket,
} from '../domain/discoverTypes';
import { resolveKeyedTabSlot, resolveSingleSlot } from '../domain/tabSlotState';

const SEARCH_DEBOUNCE_MS = 280;

const SOLANA_MINT_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/u;

const EMPTY_TOKENS: DiscoverToken[] = [];

const EMPTY_PERPS: DiscoverPerpMarket[] = [];

const EMPTY_DAPPS: DappSite[] = [];

const EMPTY_PREDICT_FEED: PredictFeedResult = { live: [], trending: [] };

function matches(query: string, values: string[]): boolean {
  if (query.length === 0) {
    return true;
  }

  return values.some((value) => value.toLowerCase().includes(query));
}

export function useDiscover() {
  const [activeSection, setActiveSection] = useState<DiscoverSection>('tokens');
  const [searchQuery, setSearchQuery] = useState('');
  const [tokenTab, setTokenTab] = useState<DiscoverTab>('trending');
  const [dappCategory, setDappCategory] = useState<DappCategory>('All');
  const [predictCategory, setPredictCategory] = useState<PredictCategory>('All');

  // Keyed per-tab stores prevent stale previous-tab rows from bleeding across switches
  // and let frame-0 rendering synchronously distinguish "loading" (`undefined`) from "empty" (`[]`).
  const [tokensByTab, setTokensByTab] = useState<Partial<Record<DiscoverTab, DiscoverToken[]>>>(
    () => {
      const cached = discoverRepository.getCachedDiscoverTokens('trending');

      return cached !== undefined ? { trending: cached } : {};
    },
  );

  const [perpMarketsState, setPerpMarketsState] = useState<DiscoverPerpMarket[] | undefined>(() =>
    discoverRepository.getCachedPerpMarkets(),
  );

  const [dappsByCategory, setDappsByCategory] = useState<Partial<Record<DappCategory, DappSite[]>>>(
    () => {
      const cached = discoverRepository.getCachedExploreDapps('All');

      return cached !== undefined ? { All: cached } : {};
    },
  );

  const [predictByCategory, setPredictByCategory] = useState<
    Partial<Record<PredictCategory, PredictFeedResult>>
  >(() => {
    const cached = discoverRepository.getCachedPredictionFeed('All');

    return cached !== undefined ? { All: cached } : {};
  });

  const [remoteSearchTokens, setRemoteSearchTokens] = useState<DiscoverToken[] | null>(null);
  const [isSearchingTokens, setIsSearchingTokens] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const tokenRequestRef = useRef<Partial<Record<DiscoverTab, number>>>({});
  const dappRequestRef = useRef<Partial<Record<DappCategory, number>>>({});
  const predictRequestRef = useRef<Partial<Record<PredictCategory, number>>>({});
  const perpRequestRef = useRef(0);
  const searchRequestRef = useRef(0);

  const loadTokens = useCallback(async (tab: DiscoverTab, isPullRefresh = false) => {
    const requestId = (tokenRequestRef.current[tab] ?? 0) + 1;
    tokenRequestRef.current[tab] = requestId;

    if (isPullRefresh) {
      setIsRefreshing(true);
    }

    try {
      const tokens = await discoverRepository.fetchDiscoverTokens(tab, {
        forceRefresh: isPullRefresh,
      });

      if (tokenRequestRef.current[tab] === requestId) {
        setTokensByTab((prev) => ({ ...prev, [tab]: tokens }));
      }
    } catch (cause: unknown) {
      console.warn('[useDiscover] Failed to load discover tokens:', cause);

      if (tokenRequestRef.current[tab] === requestId) {
        setTokensByTab((prev) => (prev[tab] !== undefined ? prev : { ...prev, [tab]: [] }));
      }
    } finally {
      if (isPullRefresh) {
        setIsRefreshing(false);
      }
    }
  }, []);

  const loadExploreDapps = useCallback(async (category: DappCategory, isPullRefresh = false) => {
    const requestId = (dappRequestRef.current[category] ?? 0) + 1;
    dappRequestRef.current[category] = requestId;

    if (isPullRefresh) {
      setIsRefreshing(true);
    }

    try {
      const sites = await discoverRepository.fetchExploreDapps(category, {
        forceRefresh: isPullRefresh,
      });

      if (dappRequestRef.current[category] === requestId) {
        setDappsByCategory((prev) => ({ ...prev, [category]: sites }));
      }
    } catch (cause: unknown) {
      console.warn('[useDiscover] Failed to load explore feed:', cause);

      if (dappRequestRef.current[category] === requestId) {
        setDappsByCategory((prev) =>
          prev[category] !== undefined ? prev : { ...prev, [category]: [] },
        );
      }
    } finally {
      if (isPullRefresh) {
        setIsRefreshing(false);
      }
    }
  }, []);

  const loadPredictMarkets = useCallback(
    async (category: PredictCategory, isPullRefresh = false) => {
      const requestId = (predictRequestRef.current[category] ?? 0) + 1;
      predictRequestRef.current[category] = requestId;

      if (isPullRefresh) {
        setIsRefreshing(true);
      }

      try {
        const feed = await discoverRepository.fetchPredictionFeed(category, {
          forceRefresh: isPullRefresh,
        });

        if (predictRequestRef.current[category] === requestId) {
          setPredictByCategory((prev) => ({ ...prev, [category]: feed }));
        }
      } catch (cause: unknown) {
        console.warn('[useDiscover] Failed to load prediction markets:', cause);

        if (predictRequestRef.current[category] === requestId) {
          setPredictByCategory((prev) =>
            prev[category] !== undefined ? prev : { ...prev, [category]: EMPTY_PREDICT_FEED },
          );
        }
      } finally {
        if (isPullRefresh) {
          setIsRefreshing(false);
        }
      }
    },
    [],
  );

  const loadPerpMarkets = useCallback(async (isPullRefresh = false) => {
    const requestId = ++perpRequestRef.current;

    if (isPullRefresh) {
      setIsRefreshing(true);
    }

    try {
      const markets = await discoverRepository.fetchPerpMarkets({
        forceRefresh: isPullRefresh,
      });

      if (perpRequestRef.current === requestId) {
        setPerpMarketsState(markets);
      }
    } catch (cause: unknown) {
      console.warn('[useDiscover] Failed to load perp markets:', cause);

      if (perpRequestRef.current === requestId) {
        setPerpMarketsState((prev) => prev ?? []);
      }
    } finally {
      if (isPullRefresh) {
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (activeSection === 'tokens') {
      void loadTokens(tokenTab);
    }
  }, [activeSection, tokenTab, loadTokens]);

  useEffect(() => {
    void tokenBookmarksService.syncFromBackend();
  }, []);

  useEffect(() => {
    if (activeSection !== 'tokens' || tokenTab !== 'bookmarked') {
      return undefined;
    }

    void tokenBookmarksService.syncFromBackend();

    return tokenBookmarksService.subscribe(() => {
      void loadTokens('bookmarked');
    });
  }, [activeSection, tokenTab, loadTokens]);

  useEffect(() => {
    if (activeSection === 'perps') {
      void loadPerpMarkets();
    }
  }, [activeSection, loadPerpMarkets]);

  useEffect(() => {
    if (activeSection === 'dapps') {
      void loadExploreDapps(dappCategory);
    }
  }, [activeSection, dappCategory, loadExploreDapps]);

  useEffect(() => {
    if (activeSection === 'predict') {
      void loadPredictMarkets(predictCategory);
    }
  }, [activeSection, predictCategory, loadPredictMarkets]);

  const trimmedQuery = searchQuery.trim();
  const query = trimmedQuery.toLowerCase();
  const normalizedTokenQuery = query.replace(/^\$+/u, '');

  useEffect(() => {
    if (activeSection !== 'tokens' || trimmedQuery.length === 0) {
      searchRequestRef.current += 1;
      setRemoteSearchTokens(null);
      setIsSearchingTokens(false);

      return undefined;
    }

    const requestId = ++searchRequestRef.current;
    const isExactMint = SOLANA_MINT_PATTERN.test(trimmedQuery);
    const delayMs = isExactMint ? 0 : SEARCH_DEBOUNCE_MS;

    setIsSearchingTokens(true);

    const timeoutId = setTimeout(() => {
      void discoverRepository
        .searchDiscoverTokens(trimmedQuery, 30)
        .then((results) => {
          if (searchRequestRef.current === requestId) {
            setRemoteSearchTokens(results);
          }
        })
        .catch((cause) => {
          console.warn('[useDiscover] Remote token search failed:', cause);

          if (searchRequestRef.current === requestId) {
            setRemoteSearchTokens([]);
          }
        })
        .finally(() => {
          if (searchRequestRef.current === requestId) {
            setIsSearchingTokens(false);
          }
        });
    }, delayMs);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [activeSection, trimmedQuery]);

  // Synchronous frame-0 slot resolution for each tab/section.
  const activeTokenSlot = resolveKeyedTabSlot({
    activeKey: tokenTab,
    stateByKey: tokensByTab,
    getCached: (tab) => discoverRepository.getCachedDiscoverTokens(tab),
    emptyValue: EMPTY_TOKENS,
  });

  const activePerpSlot = resolveSingleSlot({
    stateValue: perpMarketsState,
    cachedValue: discoverRepository.getCachedPerpMarkets(),
    emptyValue: EMPTY_PERPS,
  });

  const activeDappSlot = resolveKeyedTabSlot({
    activeKey: dappCategory,
    stateByKey: dappsByCategory,
    getCached: (category) => discoverRepository.getCachedExploreDapps(category),
    emptyValue: EMPTY_DAPPS,
  });

  const activePredictSlot = resolveKeyedTabSlot({
    activeKey: predictCategory,
    stateByKey: predictByCategory,
    getCached: (category) => discoverRepository.getCachedPredictionFeed(category),
    emptyValue: EMPTY_PREDICT_FEED,
  });

  const filteredTokens = useMemo(() => {
    const localMatches = activeTokenSlot.data.filter((token) =>
      matches(normalizedTokenQuery, [
        token.name,
        token.ticker,
        token.ticker.replace(/^\$+/u, ''),
        token.id,
      ]),
    );

    if (trimmedQuery.length === 0) {
      return localMatches;
    }

    if (remoteSearchTokens === null) {
      return localMatches;
    }

    const merged: DiscoverToken[] = [];
    const seenIds = new Set<string>();

    for (const token of remoteSearchTokens) {
      if (!seenIds.has(token.id)) {
        seenIds.add(token.id);
        merged.push(token);
      }
    }

    for (const token of localMatches) {
      if (!seenIds.has(token.id)) {
        seenIds.add(token.id);
        merged.push(token);
      }
    }

    return merged;
  }, [activeTokenSlot.data, normalizedTokenQuery, trimmedQuery.length, remoteSearchTokens]);

  const filteredPerpMarkets = useMemo(
    () => filterAndRankPerpMarkets(activePerpSlot.data, searchQuery),
    [activePerpSlot.data, searchQuery],
  );

  const filteredDapps = useMemo(() => {
    const list =
      dappCategory === 'All'
        ? activeDappSlot.data
        : activeDappSlot.data.filter((item) => item.category === dappCategory);

    return list.filter((site) => matches(query, [site.name, site.category]));
  }, [activeDappSlot.data, dappCategory, query]);

  const filterPredictList = useCallback(
    (items: PredictMarket[]) => {
      const categoryScoped =
        predictCategory === 'All'
          ? items
          : items.filter((item) => item.category === predictCategory);

      return categoryScoped.filter((market) =>
        matches(query, [
          market.title,
          market.category,
          ...market.outcomes.map((outcome) => outcome.name),
        ]),
      );
    },
    [predictCategory, query],
  );

  const filteredLivePredictMarkets = useMemo(
    () => filterPredictList(activePredictSlot.data.live),
    [filterPredictList, activePredictSlot.data.live],
  );

  const filteredPredictMarkets = useMemo(
    () => filterPredictList(activePredictSlot.data.trending),
    [filterPredictList, activePredictSlot.data.trending],
  );

  const clearSearch = useCallback(() => {
    setSearchQuery('');
  }, []);

  const refresh = useCallback(async () => {
    if (activeSection === 'tokens') {
      await loadTokens(tokenTab, true);
    } else if (activeSection === 'perps') {
      await loadPerpMarkets(true);
    } else if (activeSection === 'dapps') {
      await loadExploreDapps(dappCategory, true);
    } else if (activeSection === 'predict') {
      await loadPredictMarkets(predictCategory, true);
    }
  }, [
    activeSection,
    tokenTab,
    dappCategory,
    predictCategory,
    loadTokens,
    loadPerpMarkets,
    loadExploreDapps,
    loadPredictMarkets,
  ]);

  const isSectionLoading =
    activeSection === 'tokens'
      ? activeTokenSlot.phase === 'loading' ||
        (trimmedQuery.length > 0 && isSearchingTokens && filteredTokens.length === 0)
      : activeSection === 'perps'
        ? activePerpSlot.phase === 'loading'
        : activeSection === 'dapps'
          ? activeDappSlot.phase === 'loading'
          : activePredictSlot.phase === 'loading';

  return {
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    clearSearch,
    tokenTab,
    setTokenTab,
    dappCategory,
    setDappCategory,
    predictCategory,
    setPredictCategory,
    tokens: filteredTokens,
    perpMarkets: filteredPerpMarkets,
    dapps: filteredDapps,
    livePredictMarkets: filteredLivePredictMarkets,
    predictMarkets: filteredPredictMarkets,
    isLoading: isSectionLoading,
    isRefreshing,
    refresh,
  };
}
