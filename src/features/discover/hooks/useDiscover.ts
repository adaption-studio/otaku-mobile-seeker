import { useMemo, useState } from 'react';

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
    const baseDapps = discoverRepository.getDapps(dappCategory, dappSort);
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return baseDapps;
    }

    return baseDapps.filter((dapp) => {
      const nameMatch = dapp.name.toLowerCase().includes(query);
      const categoryMatch = dapp.category.toLowerCase().includes(query);

      return nameMatch || categoryMatch;
    });
  }, [dappCategory, dappSort, searchQuery]);

  const predictMarkets = useMemo<PredictMarket[]>(() => {
    const baseMarkets = discoverRepository.getPredictMarkets(predictCategory);
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return baseMarkets;
    }

    return baseMarkets.filter((market) => {
      const titleMatch = market.title.toLowerCase().includes(query);

      const categoryMatch = market.category.toLowerCase().includes(query);

      const outcomeMatch = market.outcomes.some((outcome) =>
        outcome.name.toLowerCase().includes(query)
      );

      return titleMatch || categoryMatch || outcomeMatch;
    });
  }, [predictCategory, searchQuery]);

  const clearSearch = () => {
    setSearchQuery('');
  };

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
  };
}
