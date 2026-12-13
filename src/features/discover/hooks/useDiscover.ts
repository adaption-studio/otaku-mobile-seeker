import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { discoverRepository } from '../data/discoverRepository';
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
  const [perpMarkets, setPerpMarkets] = useState<DiscoverPerpMarket[]>([]);
  const [dapps, setDapps] = useState<DappSite[]>([]);
  const [livePredictMarkets, setLivePredictMarkets] = useState<PredictMarket[]>([]);
  const [predictMarkets, setPredictMarkets] = useState<PredictMarket[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const tokenRequestRef = useRef(0);

  const loadTokens = useCallback(async (tab: DiscoverTab, isPullRefresh = false) => {
    const requestId = ++tokenRequestRef.current;

    if (isPullRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
      setTrendingTokens([]);
    }

    try {
      const tokens = await discoverRepository.fetchDiscoverTokens(tab);

      if (tokenRequestRef.current === requestId) {
        setTrendingTokens(tokens);
      }
    } catch (cause: unknown) {
      console.warn('[useDiscover] Failed to load discover tokens:', cause);

      if (tokenRequestRef.current === requestId && !isPullRefresh) {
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
    setIsLoading(true);

    try {
      setDapps(await discoverRepository.fetchExploreDapps(category));
    } catch (cause: unknown) {
      console.warn('[useDiscover] Failed to load explore feed:', cause);
      setDapps([]);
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
      setPerpMarkets(await discoverRepository.fetchPerpMarkets());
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

  const query = searchQuery.trim().toLowerCase();

  const filteredTokens = useMemo(
    () => trendingTokens.filter((token) => matches(query, [token.name, token.ticker, token.id])),
    [trendingTokens, query]
  );

  const filteredPerpMarkets = useMemo(
    () =>
      perpMarkets.filter((perp) =>
        matches(query, [perp.symbol, perp.underlyingName, perp.baseAsset, perp.id]),
      ),
    [perpMarkets, query],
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
    isLoading,
    isRefreshing,
    refresh,
  };
}
