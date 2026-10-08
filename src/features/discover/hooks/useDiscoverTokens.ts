import { useMemo, useState } from 'react';

import { discoverRepository } from '../data/discoverRepository';
import type { DiscoverTab, DiscoverToken } from '../domain/discoverTypes';

export function useDiscoverTokens() {
  const [activeTab, setActiveTab] = useState<DiscoverTab>('trending');
  const [searchQuery, setSearchQuery] = useState('');

  const tokens = useMemo<DiscoverToken[]>(() => {
    const baseTokens = discoverRepository.getTokens(activeTab);
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return baseTokens;
    }

    return baseTokens.filter((token) => {
      const nameMatch = token.name.toLowerCase().includes(query);
      const tickerMatch = token.ticker.toLowerCase().includes(query);

      return nameMatch || tickerMatch;
    });
  }, [activeTab, searchQuery]);

  const clearSearch = () => {
    setSearchQuery('');
  };

  return {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    tokens,
    clearSearch,
  };
}
