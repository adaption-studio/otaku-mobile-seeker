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

  const [rawTokens, setRawTokens] = useState<DiscoverToken[]>([]);
  const [rawDapps, setRawDapps] = useState<DappSite[]>([]);
  const [rawPredictMarkets, setRawPredictMarkets] = useState<PredictMarket[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadTokens = useCallback(async (tab: DiscoverTab) => {
    setIsLoading(true);

    try {
      setRawTokens(await discoverRepository.fetchDiscoverTokens(tab));
    } catch (err: unknown) {
      console.warn('[useDiscover] Failed to load tokens:', err instanceof Error ? err.message : String(err));
      setRawTokens([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadExploreDapps = useCallback(async (category: DappCategory) => {
    setIsLoading(true);

    try {
      setRawDapps(await discoverRepository.fetchExploreDapps(category));
    } catch (err: unknown) {
      console.warn('[useDiscover] Failed to load explore feed:', err instanceof Error ? err.message : String(err));
      setRawDapps([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadPredictMarkets = useCallback(async (category: PredictCategory) => {
    setIsLoading(true);

    try {
      setRawPredictMarkets(await discoverRepository.fetchPredictionMarkets(category));
    } catch (err: unknown) {
      console.warn('[useDiscover] Failed to load prediction markets:', err instanceof Error ? err.message : String(err));
      setRawPredictMarkets([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeSection === 'tokens') {
      void loadTokens(tokensTab);
    }
  }, [activeSection, tokensTab, loadTokens]);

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
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return rawTokens;
    }

    return rawTokens.filter(
      (token) => token.name.toLowerCase().includes(query) || token.ticker.toLowerCase().includes(query),
    );
  }, [rawTokens, searchQuery]);

  const dapps = useMemo<DappSite[]>(() => {
    let list = [...rawDapps];

    if (dappCategory !== 'All') {
      list = list.filter((item) => item.category === dappCategory);
    }

    list.sort(dappSort === 'name' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => a.rank - b.rank);

    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return list;
    }

    return list.filter(
      (dapp) => dapp.name.toLowerCase().includes(query) || dapp.category.toLowerCase().includes(query),
    );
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

    return list.filter(
      (market) =>
        market.title.toLowerCase().includes(query) ||
        market.category.toLowerCase().includes(query) ||
        market.outcomes.some((outcome) => outcome.name.toLowerCase().includes(query)),
    );
  }, [rawPredictMarkets, predictCategory, searchQuery]);

  const clearSearch = () => {
    setSearchQuery('');
  };

  const refresh = useCallback(async () => {
    if (activeSection === 'tokens') {
      await loadTokens(tokensTab);
    } else if (activeSection === 'dapps') {
      await loadExploreDapps(dappCategory);
    } else if (activeSection === 'predict') {
      await loadPredictMarkets(predictCategory);
    }
  }, [activeSection, tokensTab, dappCategory, predictCategory, loadTokens, loadExploreDapps, loadPredictMarkets]);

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
