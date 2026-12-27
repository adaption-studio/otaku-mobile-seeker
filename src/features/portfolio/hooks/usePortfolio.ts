import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useMemo, useState } from 'react';

import type {
  CollectibleItem,
  PerpPositionHoldingItem,
  PortfolioSummary,
  PortfolioTab,
  PredictionHoldingItem,
  PromoBannerItem,
  TokenItem,
} from '@/features/portfolio/domain/portfolioTypes';
import { ensureOverlayVoiceKeyProvisioned } from '@/services/assistant/overlayVoiceKeySync';
import { sessionStore } from '@/services/auth/sessionStore';
import { fetchPerpPositions, type PerpPositionDto } from '@/services/perps/perpsApi';
import {
  applyLiveMidsToPerpPositions,
  parsePhoenixAllMidsMessage,
  parsePhoenixTraderStatePositions,
} from '@/services/perps/perpsRealtimeParsers';
import { fetchBalanceHistory } from '@/services/portfolio/balanceHistoryApi';
import { fetchPortfolio, type UnifiedPortfolio } from '@/services/portfolio/portfolioApi';
import { nftRepository } from '@/features/nft-details/data/nftRepository';
import { fetchPredictPositions, type PredictPosition } from '@/services/prediction/predictionApi';
import { resolveUserAvatarUri } from '@/services/profile/defaultAvatars';
import { profileRepository as walletProfileRepository } from '@/services/profile/profileRepository';
import { useWalletProfile } from '@/services/profile/useWalletProfile';
import { fetchUserProfile } from '@/services/profile/userProfileApi';
import { walletRealtimeClient } from '@/services/realtime/walletRealtimeClient';
import { normalizeTokenDisplayName } from '@/shared/tokens/displayName';
import { useCurrency } from '@/shared/hooks/useCurrency';
import { useActiveWalletAddress } from '@/services/wallet/walletAccountService';

function shortAddress(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export type UsePortfolioResult = {
  summary: PortfolioSummary;
  activeTab: PortfolioTab;
  setActiveTab: (tab: PortfolioTab) => void;
  tokens: TokenItem[];
  collectibles: CollectibleItem[];
  perpPositions: PerpPositionHoldingItem[];
  predictions: PredictionHoldingItem[];
  promoBanner: PromoBannerItem | null;
  dismissPromoBanner: () => void;
  copyWalletAddress: () => void;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

/**
 * Wallet portfolio sourced from the backend (`/api/v1/portfolio` +
 * `/balance-history`). Refetches on realtime wallet activity (no polling).
 */
export function usePortfolio(): UsePortfolioResult {
  const activeAddress = useActiveWalletAddress();
  const profile = useWalletProfile();
  const { setSolPriceUsd } = useCurrency();
  const [activeTab, setActiveTab] = useState<PortfolioTab>('tokens');
  const [promoBanner] = useState<PromoBannerItem | null>(null);
  const [portfolio, setPortfolio] = useState<UnifiedPortfolio | null>(null);
  const [rawPerpPositions, setRawPerpPositions] = useState<PerpPositionDto[]>([]);
  const [rawPositions, setRawPositions] = useState<PredictPosition[]>([]);
  const [balanceHistory, setBalanceHistory] = useState<number[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (options?: { noCache?: boolean }) => {
      if (activeAddress === null || activeAddress.length === 0) {
        setPortfolio(null);
        setRawPerpPositions([]);
        setRawPositions([]);
        setBalanceHistory([]);

        return;
      }

      await sessionStore.ensureLoaded();

      if (sessionStore.getAccessToken() === null) {
        return;
      }

      // Silently seal the scoped device Voice API key inside AndroidKeyStore so the
      // system assistant overlay works natively outside the app without any setup UI.
      void ensureOverlayVoiceKeyProvisioned(activeAddress);

      setIsRefreshing(true);

      try {
        const [nextPortfolio, history, nextPerps, nextPositions] = await Promise.all([
          fetchPortfolio({ noCache: options?.noCache ?? false }),
          fetchBalanceHistory().catch(() => ({ points: [], solPrice: 0 })),
          fetchPerpPositions().catch(() => []),
          fetchPredictPositions(activeAddress).catch(() => []),
        ]);

        setPortfolio(nextPortfolio);
        nftRepository.seedFromPortfolio(nextPortfolio.collectibles);
        setRawPerpPositions(nextPerps);
        setRawPositions(nextPositions);
        setBalanceHistory(history.points.map((point) => point.usdValue));

        if (history.solPrice > 0) {
          setSolPriceUsd(history.solPrice);
        }

        setError(null);
      } catch (cause: unknown) {
        setError(cause instanceof Error ? cause.message : 'Failed to load your portfolio.');
      } finally {
        setIsRefreshing(false);
      }
    },
    [activeAddress, setSolPriceUsd],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Reload automatically as soon as post-signup SIWS registration establishes the session token.
  useEffect(() => {
    let hadToken = sessionStore.getAccessToken() !== null;

    return sessionStore.subscribe((next) => {
      const hasToken = next !== null;

      if (!hadToken && hasToken) {
        void load();
      }

      hadToken = hasToken;
    });
  }, [load]);

  // Ensure signup/login default avatar & backend username hydrate across Header, TabBar, and Profile.
  useEffect(() => {
    if (activeAddress === null || activeAddress.length === 0) {
      return undefined;
    }

    if (profile !== null && profile.avatarUrl !== null && profile.avatarUrl.length > 0) {
      return undefined;
    }

    let cancelled = false;

    void sessionStore.ensureLoaded().then(async () => {
      if (cancelled || sessionStore.getAccessToken() === null) {
        return;
      }

      try {
        const remote = await fetchUserProfile();

        if (cancelled) {
          return;
        }

        walletProfileRepository.set({
          username: remote.username,
          displayName: remote.displayName ?? null,
          avatarUrl: resolveUserAvatarUri(remote.avatarUrl, activeAddress),
        });
      } catch (cause: unknown) {
        console.warn('[usePortfolio] Failed to hydrate profile avatar:', cause);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeAddress, profile]);

  // Push-based invalidation: any confirmed wallet activity refetches fresh data.
  useEffect(() => {
    const unsubscribe = walletRealtimeClient.subscribe((event) => {
      if (event.type === 'wallet.portfolio.invalidate' || event.status === 'confirmed') {
        void load({ noCache: true });
      }
    });

    return unsubscribe;
  }, [load]);

  // Real-time Phoenix traderState stream: updates open perp positions immediately on fill/margin change.
  useEffect(() => {
    if (activeAddress === null || activeAddress.length === 0) {
      return undefined;
    }

    const unsubscribeTraderState = walletRealtimeClient.subscribeChannel(
      { channel: 'traderState' },
      (payload) => {
        const parsedPositions = parsePhoenixTraderStatePositions(payload);

        if (parsedPositions !== null) {
          setRawPerpPositions(parsedPositions);

          return;
        }

        // Fallback when Phoenix emits a lightweight delta event without embedded positions array.
        void fetchPerpPositions()
          .then((nextPositions) => {
            setRawPerpPositions(nextPositions);
          })
          .catch((cause: unknown) => {
            console.warn('[usePortfolio] Failed to refresh perp positions after traderState delta:', cause);
          });
      },
    );

    return unsubscribeTraderState;
  }, [activeAddress]);

  const hasPerpPositions = rawPerpPositions.length > 0;

  // Real-time Phoenix allMids stream: live mark price, notional, and unrealized PnL for open perps.
  useEffect(() => {
    if (activeAddress === null || activeAddress.length === 0 || !hasPerpPositions) {
      return undefined;
    }

    const unsubscribeMids = walletRealtimeClient.subscribeChannel(
      { channel: 'allMids' },
      (payload) => {
        const mids = parsePhoenixAllMidsMessage(payload);

        if (mids === null) {
          return;
        }

        setRawPerpPositions((prev) => applyLiveMidsToPerpPositions(prev, mids));
      },
    );

    return unsubscribeMids;
  }, [activeAddress, hasPerpPositions]);

  const tokens = useMemo<TokenItem[]>(
    () =>
      (portfolio?.items ?? []).map((item) => ({
        id: item.mintAddress.length > 0 ? item.mintAddress : item.symbol,
        name: normalizeTokenDisplayName(item.name),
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
        collection: collectible.collectionName || collectible.symbol,
        image: { uri: collectible.image },
        imageUrl: collectible.image,
        description: collectible.description,
        symbol: collectible.symbol,
        collectionCoingeckoId: collectible.collectionCoingeckoId,
        floorPriceUsd: collectible.floorPriceUsd,
        volume24hUsd: collectible.volume24hUsd,
      })),
    [portfolio],
  );

  const perpPositions = useMemo<PerpPositionHoldingItem[]>(
    () =>
      rawPerpPositions.map((pos) => ({
        id: pos.id,
        symbol: pos.symbol,
        perpSide: pos.side,
        sizeBase: pos.sizeBase,
        notionalUsd: pos.notionalUsd,
        entryPrice: pos.entryPrice,
        markPrice: pos.markPrice,
        unrealizedPnlUsd: pos.unrealizedPnlUsd,
        leverage: pos.leverage,
      })),
    [rawPerpPositions],
  );

  const predictions = useMemo<PredictionHoldingItem[]>(
    () =>
      rawPositions.map((pos, idx) => ({
        id: `${pos.marketId}-${pos.side}-${idx}`,
        marketId: pos.marketId,
        eventId: pos.eventId,
        title: pos.title ?? pos.marketId,
        side: pos.side,
        shares: pos.shares,
        valueUsd: pos.valueUsd,
        pnlUsd: pos.pnlUsd,
        claimable: pos.claimable,
        claimed: pos.claimed,
        imageUrl: pos.imageUrl,
      })),
    [rawPositions],
  );

  const avatarUri = useMemo(
    () => resolveUserAvatarUri(profile?.avatarUrl, activeAddress),
    [activeAddress, profile?.avatarUrl],
  );

  const summary = useMemo<PortfolioSummary>(() => {
    return {
      totalBalanceUsd: portfolio?.totalBalance ?? 0,
      changePercent: portfolio?.totalChange.percentage ?? 0,
      username: profile !== null ? `@${profile.username}` : activeAddress ? shortAddress(activeAddress) : '',
      walletAddress: activeAddress ?? '',
      avatarSource: { uri: avatarUri },
      balanceHistory: balanceHistory.length > 0 ? balanceHistory : undefined,
    };
  }, [portfolio, activeAddress, balanceHistory, profile, avatarUri]);

  const dismissPromoBanner = useCallback(() => {
    // Promo banners are not currently provided by the API.
  }, []);

  const copyWalletAddress = useCallback(() => {
    if (activeAddress === null || activeAddress.length === 0) {
      console.warn('[usePortfolio] No active wallet address to copy.');

      return;
    }

    void Clipboard.setStringAsync(activeAddress).catch((cause: unknown) => {
      console.warn('[usePortfolio] Failed to copy wallet address:', cause);
    });
  }, [activeAddress]);

  const refresh = useCallback(async () => {
    await load({ noCache: true });
  }, [load]);

  const isInitialLoading =
    activeAddress !== null && activeAddress.length > 0 && portfolio === null && error === null;

  return {
    summary,
    activeTab,
    setActiveTab,
    tokens,
    collectibles,
    perpPositions,
    predictions,
    promoBanner,
    dismissPromoBanner,
    copyWalletAddress,
    isInitialLoading,
    isRefreshing,
    error,
    refresh,
  };
}
