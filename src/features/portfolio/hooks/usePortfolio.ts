import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  MOCK_COLLECTIBLES,
  MOCK_PROMO_BANNER,
  MOCK_SUMMARY,
  MOCK_TOKENS,
} from '@/features/portfolio/data/portfolioRepository';
import type {
  CollectibleItem,
  PortfolioSummary,
  PortfolioTab,
  PromoBannerItem,
  TokenItem,
} from '@/features/portfolio/domain/portfolioTypes';

export type UsePortfolioResult = {
  summary: PortfolioSummary;
  activeTab: PortfolioTab;
  setActiveTab: (tab: PortfolioTab) => void;
  tokens: TokenItem[];
  collectibles: CollectibleItem[];
  promoBanner: PromoBannerItem | null;
  dismissPromoBanner: () => void;
  copyWalletAddress: () => Promise<void>;
  isRefreshing: boolean;
  refresh: () => Promise<void>;
};

export function usePortfolio(): UsePortfolioResult {
  const [activeTab, setActiveTab] = useState<PortfolioTab>('tokens');
  const [promoBanner, setPromoBanner] = useState<PromoBannerItem | null>(MOCK_PROMO_BANNER);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current !== null) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
  }, []);

  const dismissPromoBanner = useCallback(() => {
    setPromoBanner(null);
  }, []);

  const copyWalletAddress = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(MOCK_SUMMARY.walletAddress);
    } catch {
      // Fallback
    }
  }, []);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);

    if (refreshTimerRef.current !== null) {
      clearTimeout(refreshTimerRef.current);
    }

    refreshTimerRef.current = setTimeout(() => {
      setIsRefreshing(false);
      refreshTimerRef.current = null;
    }, 800);
  }, []);

  return {
    summary: MOCK_SUMMARY,
    activeTab,
    setActiveTab,
    tokens: MOCK_TOKENS,
    collectibles: MOCK_COLLECTIBLES,
    promoBanner,
    dismissPromoBanner,
    copyWalletAddress,
    isRefreshing,
    refresh,
  };
}
