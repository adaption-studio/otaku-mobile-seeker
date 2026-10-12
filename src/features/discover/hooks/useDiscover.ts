import { useCallback, useEffect, useMemo, useState } from 'react';

import { discoverRepository } from '../data/discoverRepository';
import type {
  DappCategory,
  DappSite,
  DappSortOption,
  DiscoverSection,
  DiscoverTab,
  DiscoverToken,
  PredictCategory,
  PredictMarket,
} from '../domain/discoverTypes';

export function useDiscover() {
  const [activeSection, setActiveSection] = useState<DiscoverSection>('tokens');
  const [tokensTab, setTokensTab] = useState<DiscoverTab>('trending');
  const [searchQuery, setSearchQuery] = useState('');
  const [dappCategory, setDappCategory] = useState<DappCategory>('All');
  const [dappSort, setDappSort] = useState<DappSortOption>('rank');
  const [predictCategory, setPredictCategory] = useState<PredictCategory>('All');

  const [rawDapps, setRawDapps] = useState<DappSite[]>(() =>
    discoverRepository.getDapps(dappCategory, dappSort)
  );

  const [rawPredictMarkets, setRawPredictMarkets] = useState<PredictMarket[]>(() =>
    discoverRepository.getPredictMarkets(predictCategory)
  );

  const [isLoading, setIsLoading] = useState(false);

  // Sync dApps from backend explore feed
  const loadExploreDapps = useCallback(async (category: DappCategory) => {
    setIsLoading(true);

    try {
      const live = await discoverRepository.fetchExploreDapps(category);

      setRawDapps(live);
    } catch (err: unknown) {
      console.warn(
        '[useDiscover] Failed to load explore feed:',
        err instanceof Error ? err.message : String(err)
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Sync prediction markets from Panta
  const loadPredictMarkets = useCallback(async (category: PredictCategory) => {
    setIsLoading(true);

    try {
      const live = await discoverRepository.fetchPredictionMarkets(category);

      setRawPredictMarkets(live);
    } catch (err: unknown) {
      console.warn(
        '[useDiscover] Failed to load prediction markets:',
        err instanceof Error ? err.message : String(err)
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Trigger loads when active section or categories change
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

  const tokens = useMemo<DiscoverToken[]>(() => {
    const baseTokens = discoverRepository.getTokens(tokensTab);
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return baseTokens;
    }

    return baseTokens.filter((token) => {
      const nameMatch = token.name.toLowerCase().includes(query);
      const tickerMatch = token.ticker.toLowerCase().includes(query);

      return nameMatch || tickerMatch;
    });
  }, [tokensTab, searchQuery]);

  const dapps = useMemo<DappSite[]>(() => {
    let list = [...rawDapps];

    if (dappCategory !== 'All') {
      list = list.filter((item) => item.category === dappCategory);
    }

    if (dappSort === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list.sort((a, b) => a.rank - b.rank);
    }

    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return list;
    }

    return list.filter((dapp) => {
      const nameMatch = dapp.name.toLowerCase().includes(query);
      const categoryMatch = dapp.category.toLowerCase().includes(query);

      return nameMatch || categoryMatch;
    });
  }, [rawDapps, dappCategory, dappSort, searchQuery]);

  const predictMarkets = useMemo<PredictMarket[]>(() => {
    let list = [...rawPredictMarkets];

    if (predictCategory !== 'All') {
      list = list.filter((item) => item.category === predictCategory);
    }

    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return list;
    }

    return list.filter((market) => {
      const titleMatch = market.title.toLowerCase().includes(query);
      const categoryMatch = market.category.toLowerCase().includes(query);

      const outcomeMatch = market.outcomes.some((outcome) =>
        outcome.name.toLowerCase().includes(query)
      );

      return titleMatch || categoryMatch || outcomeMatch;
    });
  }, [rawPredictMarkets, predictCategory, searchQuery]);

  const clearSearch = () => {
    setSearchQuery('');
  };

  const refresh = useCallback(async () => {
    if (activeSection === 'dapps') {
      await loadExploreDapps(dappCategory);
    } else if (activeSection === 'predict') {
      await loadPredictMarkets(predictCategory);
    }
  }, [activeSection, dappCategory, predictCategory, loadExploreDapps, loadPredictMarkets]);

  return {
    activeSection,
    setActiveSection,
    tokensTab,
    setTokensTab,
    searchQuery,
    setSearchQuery,
    clearSearch,
    dappCategory,
    setDappCategory,
    dappSort,
    setDappSort,
    predictCategory,
    setPredictCategory,
    tokens,
    dapps,
    predictMarkets,
    isLoading,
    refresh,
  };
}
