import * as Clipboard from 'expo-clipboard';
import { useCallback, useState } from 'react';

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
import { useNotification } from '@/shared/providers/NotificationProvider';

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
  const { showSuccess } = useNotification();
  const [activeTab, setActiveTab] = useState<PortfolioTab>('tokens');
  const [promoBanner, setPromoBanner] = useState<PromoBannerItem | null>(MOCK_PROMO_BANNER);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const dismissPromoBanner = useCallback(() => {
    setPromoBanner(null);
  }, []);

  const copyWalletAddress = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(MOCK_SUMMARY.walletAddress);
      showSuccess('Address copied!', 'Wallet address copied to clipboard.');
    } catch {
      // Fallback
    }
  }, [showSuccess]);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    // Simulate refresh / network read
    setTimeout(() => {
      setIsRefreshing(false);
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
