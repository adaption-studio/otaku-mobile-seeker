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
  PredictMarket,
} from '../domain/discoverTypes';

const SEARCH_DEBOUNCE_MS = 280;

const SOLANA_MINT_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/u;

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

  const [trendingTokens, setTrendingTokens] = useState<DiscoverToken[]>([]);
  const [remoteSearchTokens, setRemoteSearchTokens] = useState<DiscoverToken[] | null>(null);
  const [isSearchingTokens, setIsSearchingTokens] = useState(false);
  const [perpMarkets, setPerpMarkets] = useState<DiscoverPerpMarket[]>([]);
  const [dapps, setDapps] = useState<DappSite[]>([]);
  const [livePredictMarkets, setLivePredictMarkets] = useState<PredictMarket[]>([]);
  const [predictMarkets, setPredictMarkets] = useState<PredictMarket[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const tokenRequestRef = useRef(0);
  const searchRequestRef = useRef(0);

  const loadTokens = useCallback(async (tab: DiscoverTab, isPullRefresh = false) => {
    const requestId = ++tokenRequestRef.current;
    const cached = discoverRepository.getCachedDiscoverTokens(tab);

    if (isPullRefresh) {
      setIsRefreshing(true);
    } else if (cached !== undefined && cached.length > 0) {
      setTrendingTokens(cached);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    try {
      const tokens = await discoverRepository.fetchDiscoverTokens(tab, {
        forceRefresh: isPullRefresh,
      });

      if (tokenRequestRef.current === requestId) {
        setTrendingTokens(tokens);
      }
    } catch (cause: unknown) {
      console.warn('[useDiscover] Failed to load discover tokens:', cause);

      if (tokenRequestRef.current === requestId && !isPullRefresh && cached === undefined) {
        setTrendingTokens([]);
      }
    } finally {
      if (tokenRequestRef.current === requestId) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  const loadExploreDapps = useCallback(async (category: DappCategory) => {
    const cached = discoverRepository.getCachedExploreDapps(category);

    if (cached !== undefined && cached.length > 0) {
      setDapps(cached);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    try {
      setDapps(await discoverRepository.fetchExploreDapps(category));
    } catch (cause: unknown) {
      console.warn('[useDiscover] Failed to load explore feed:', cause);

      if (cached === undefined) {
        setDapps([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadPredictMarkets = useCallback(async (category: PredictCategory, refreshing = false) => {
    if (refreshing) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const feed = await discoverRepository.fetchPredictionFeed(category);
      setLivePredictMarkets(feed.live);
      setPredictMarkets(feed.trending);
    } catch (cause: unknown) {
      console.warn('[useDiscover] Failed to load prediction markets:', cause);
      setLivePredictMarkets([]);
      setPredictMarkets([]);
    } finally {
      if (refreshing) {
        setIsRefreshing(false);
      } else {
        setIsLoading(false);
      }
    }
  }, []);

  const loadPerpMarkets = useCallback(async (isPullRefresh = false) => {
    if (isPullRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      setPerpMarkets(
        await discoverRepository.fetchPerpMarkets({ forceRefresh: isPullRefresh }),
      );
    } catch (cause: unknown) {
      console.warn('[useDiscover] Failed to load perp markets:', cause);
      setPerpMarkets([]);
    } finally {
      if (isPullRefresh) {
        setIsRefreshing(false);
      } else {
        setIsLoading(false);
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

  const filteredTokens = useMemo(() => {
    const localMatches = trendingTokens.filter((token) =>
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
  }, [trendingTokens, normalizedTokenQuery, trimmedQuery.length, remoteSearchTokens]);

  const filteredPerpMarkets = useMemo(
    () => filterAndRankPerpMarkets(perpMarkets, searchQuery),
    [perpMarkets, searchQuery],
  );

  const filteredDapps = useMemo(() => {
    const list = dappCategory === 'All' ? dapps : dapps.filter((item) => item.category === dappCategory);

    return list.filter((site) => matches(query, [site.name, site.category]));
  }, [dapps, dappCategory, query]);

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
    () => filterPredictList(livePredictMarkets),
    [filterPredictList, livePredictMarkets],
  );

  const filteredPredictMarkets = useMemo(
    () => filterPredictList(predictMarkets),
    [filterPredictList, predictMarkets],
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
      await loadExploreDapps(dappCategory);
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

  const effectiveLoading =
    isLoading ||
    (activeSection === 'tokens' &&
      trimmedQuery.length > 0 &&
      isSearchingTokens &&
      filteredTokens.length === 0);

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
    isLoading: effectiveLoading,
    isRefreshing,
    refresh,
  };
}
