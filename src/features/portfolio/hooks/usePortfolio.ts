import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import type {
  CollectibleItem,
  PortfolioSummary,
  PortfolioTab,
  PromoBannerItem,
  TokenItem,
} from '@/features/portfolio/domain/portfolioTypes';
import { fetchBalanceHistory } from '@/services/portfolio/balanceHistoryApi';
import { fetchPortfolio, type UnifiedPortfolio } from '@/services/portfolio/portfolioApi';
import { profileRepository } from '@/services/profile/profileRepository';
import { walletRealtimeClient } from '@/services/realtime/walletRealtimeClient';
import { useActiveWalletAddress } from '@/services/wallet/walletAccountService';
import { useNotification } from '@/shared/providers/NotificationProvider';

const DEFAULT_AVATAR: ImageSourcePropType = require('@/assets/home-screen/donkey_avatar.png');

function shortAddress(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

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
  error: string | null;
  refresh: () => Promise<void>;
};

/**
 * Wallet portfolio sourced from the backend (`/api/v1/portfolio` +
 * `/balance-history`). Refetches on realtime wallet activity (no polling).
 */
export function usePortfolio(): UsePortfolioResult {
  const { showError, showSuccess } = useNotification();
  const activeAddress = useActiveWalletAddress();
  const [activeTab, setActiveTab] = useState<PortfolioTab>('tokens');
  const [promoBanner] = useState<PromoBannerItem | null>(null);
  const [portfolio, setPortfolio] = useState<UnifiedPortfolio | null>(null);
  const [balanceHistory, setBalanceHistory] = useState<number[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (options?: { noCache?: boolean }) => {
      if (activeAddress === null || activeAddress.length === 0) {
        setPortfolio(null);
        setBalanceHistory([]);

        return;
      }

      setIsRefreshing(true);

      try {
        const [nextPortfolio, history] = await Promise.all([
          fetchPortfolio({ noCache: options?.noCache ?? false }),
          fetchBalanceHistory().catch(() => ({ points: [], solPrice: 0 })),
        ]);

        setPortfolio(nextPortfolio);
        setBalanceHistory(history.points.map((point) => point.usdValue));
        setError(null);
      } catch (cause: unknown) {
        setError(cause instanceof Error ? cause.message : 'Failed to load your portfolio.');
      } finally {
        setIsRefreshing(false);
      }
    },
    [activeAddress],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Push-based invalidation: any confirmed wallet activity refetches fresh data.
  useEffect(() => {
    const unsubscribe = walletRealtimeClient.subscribe((event) => {
      if (event.type === 'wallet.portfolio.invalidate' || event.status === 'confirmed') {
        void load({ noCache: true });
      }
    });

    return unsubscribe;
  }, [load]);

  const tokens = useMemo<TokenItem[]>(
    () =>
      (portfolio?.items ?? []).map((item) => ({
        id: item.mintAddress.length > 0 ? item.mintAddress : item.symbol,
        name: item.name,
        ticker: `$${item.symbol.toUpperCase()}`,
        icon: { uri: item.icon },
        balanceUsd: item.numericValue,
        tokenAmount: item.balance,
        priceChangePercent: item.change,
        timeframe: '24h',
        marketCap: item.marketCap,
      })),
    [portfolio],
  );

  const collectibles = useMemo<CollectibleItem[]>(
    () =>
      (portfolio?.collectibles ?? []).map((collectible) => ({
        id: collectible.id,
        name: collectible.name,
        collection: collectible.symbol,
        image: { uri: collectible.image },
      })),
    [portfolio],
  );

  const summary = useMemo<PortfolioSummary>(() => {
    const profile = profileRepository.get();

    return {
      totalBalanceUsd: portfolio?.totalBalance ?? 0,
      changePercent: portfolio?.totalChange.percentage ?? 0,
      username: profile !== null ? `@${profile.username}` : activeAddress ? shortAddress(activeAddress) : '',
      walletAddress: activeAddress ?? '',
      avatarSource: profile?.avatarUrl !== null && profile?.avatarUrl !== undefined ? { uri: profile.avatarUrl } : DEFAULT_AVATAR,
      balanceHistory: balanceHistory.length > 0 ? balanceHistory : undefined,
    };
  }, [portfolio, activeAddress, balanceHistory]);

  const dismissPromoBanner = useCallback(() => {
    // Promo banners are not currently provided by the API.
  }, []);

  const copyWalletAddress = useCallback(async () => {
    if (!activeAddress) {
      showError('Wallet Error', 'No active wallet address found. Please initialize or unlock your wallet.');

      return;
    }

    try {
      await Clipboard.setStringAsync(activeAddress);
      showSuccess('Address Copied', 'Wallet address copied to clipboard');
    } catch (err: unknown) {
      console.error('[usePortfolio] Failed to copy wallet address:', err);
      showError('Clipboard Error', 'Failed to copy address to clipboard.');
    }
  }, [activeAddress, showError, showSuccess]);

  const refresh = useCallback(async () => {
    await load({ noCache: true });
  }, [load]);

  return {
    summary,
    activeTab,
    setActiveTab,
    tokens,
    collectibles,
    promoBanner,
    dismissPromoBanner,
    copyWalletAddress,
    isRefreshing,
    error,
    refresh,
  };
}
