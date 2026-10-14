import { useCallback, useEffect, useMemo, useState } from 'react';

import { discoverRepository } from '../data/discoverRepository';
import type {
  DappCategory,
  DappSite,
  DiscoverSection,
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
  const [dappCategory, setDappCategory] = useState<DappCategory>('All');
  const [predictCategory, setPredictCategory] = useState<PredictCategory>('All');

  const [trendingTokens, setTrendingTokens] = useState<DiscoverToken[]>([]);
  const [gainerTokens, setGainerTokens] = useState<DiscoverToken[]>([]);
  const [volumeTokens, setVolumeTokens] = useState<DiscoverToken[]>([]);
  const [newTokens, setNewTokens] = useState<DiscoverToken[]>([]);
  const [sites, setSites] = useState<DappSite[]>([]);
  const [dapps, setDapps] = useState<DappSite[]>([]);
  const [predictMarkets, setPredictMarkets] = useState<PredictMarket[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadTokensHome = useCallback(async () => {
    setIsLoading(true);

    try {
      const [trending, gainers, volume, fresh, explore] = await Promise.allSettled([
        discoverRepository.fetchDiscoverTokens('trending'),
        discoverRepository.fetchDiscoverTokens('top_gainers'),
        discoverRepository.fetchDiscoverTokens('volume'),
        discoverRepository.fetchDiscoverTokens('new'),
        discoverRepository.fetchExploreDapps('All'),
      ]);

      setTrendingTokens(trending.status === 'fulfilled' ? trending.value : []);
      setGainerTokens(gainers.status === 'fulfilled' ? gainers.value : []);
      setVolumeTokens(volume.status === 'fulfilled' ? volume.value : []);
      setNewTokens(fresh.status === 'fulfilled' ? fresh.value : []);
      setSites(explore.status === 'fulfilled' ? explore.value : []);
    } finally {
      setIsLoading(false);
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

  const loadPredictMarkets = useCallback(async (category: PredictCategory) => {
    setIsLoading(true);

    try {
      setPredictMarkets(await discoverRepository.fetchPredictionMarkets(category));
    } catch (cause: unknown) {
      console.warn('[useDiscover] Failed to load prediction markets:', cause);
      setPredictMarkets([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeSection === 'tokens') {
      void loadTokensHome();
    }
  }, [activeSection, loadTokensHome]);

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

  const filteredTrending = useMemo(
    () => trendingTokens.filter((token) => matches(query, [token.name, token.ticker])),
    [trendingTokens, query]
  );

  const filteredGainers = useMemo(
    () => gainerTokens.filter((token) => matches(query, [token.name, token.ticker])),
    [gainerTokens, query]
  );

  const filteredVolume = useMemo(
    () => volumeTokens.filter((token) => matches(query, [token.name, token.ticker])),
    [volumeTokens, query]
  );

  const filteredNew = useMemo(
    () => newTokens.filter((token) => matches(query, [token.name, token.ticker])),
    [newTokens, query]
  );

  const filteredSites = useMemo(
    () => sites.filter((site) => matches(query, [site.name, site.category])),
    [sites, query]
  );

  const filteredDapps = useMemo(() => {
    const list = dappCategory === 'All' ? dapps : dapps.filter((item) => item.category === dappCategory);

    return list.filter((site) => matches(query, [site.name, site.category]));
  }, [dapps, dappCategory, query]);

  const filteredPredictMarkets = useMemo(() => {
    const list =
      predictCategory === 'All'
        ? predictMarkets
        : predictMarkets.filter((item) => item.category === predictCategory);

    return list.filter((market) =>
      matches(query, [market.title, market.category, ...market.outcomes.map((outcome) => outcome.name)])
    );
  }, [predictMarkets, predictCategory, query]);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
  }, []);

  const refresh = useCallback(async () => {
    if (activeSection === 'tokens') {
      await loadTokensHome();
    } else if (activeSection === 'dapps') {
      await loadExploreDapps(dappCategory);
    } else if (activeSection === 'predict') {
      await loadPredictMarkets(predictCategory);
    }
  }, [activeSection, dappCategory, predictCategory, loadTokensHome, loadExploreDapps, loadPredictMarkets]);

  return {
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    clearSearch,
    dappCategory,
    setDappCategory,
    predictCategory,
    setPredictCategory,
    trendingTokens: filteredTrending,
    gainerTokens: filteredGainers,
    volumeTokens: filteredVolume,
    newTokens: filteredNew,
    sites: filteredSites,
    dapps: filteredDapps,
    predictMarkets: filteredPredictMarkets,
    isLoading,
    refresh,
  };
}
