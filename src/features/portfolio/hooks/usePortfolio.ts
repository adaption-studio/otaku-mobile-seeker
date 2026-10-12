import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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
import { useActiveWalletAddress } from '@/services/wallet/walletAccountService';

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
  const { showError, showSuccess } = useNotification();
  const activeAddress = useActiveWalletAddress();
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

  const summary: PortfolioSummary = useMemo(
    () => ({
      ...MOCK_SUMMARY,
      walletAddress: activeAddress ?? '',
    }),
    [activeAddress]
  );

  const dismissPromoBanner = useCallback(() => {
    setPromoBanner(null);
  }, []);

  const copyWalletAddress = useCallback(async () => {
    if (!activeAddress) {
      showError(
        'Wallet Error',
        'No active wallet address found. Please initialize or unlock your wallet.'
      );
      throw new Error(
        '[usePortfolio] Cannot copy address: No active Solana wallet address found.'
      );
    }

    try {
      await Clipboard.setStringAsync(activeAddress);
      showSuccess('Address Copied', 'Wallet address copied to clipboard');
    } catch (err: unknown) {
      console.error('[usePortfolio] Failed to copy wallet address:', err);
      showError('Clipboard Error', 'Failed to copy address to clipboard.');
      throw new Error(
        `[usePortfolio] Clipboard copy failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }, [activeAddress, showError, showSuccess]);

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
    summary,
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
