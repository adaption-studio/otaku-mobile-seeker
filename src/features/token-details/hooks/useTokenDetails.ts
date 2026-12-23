import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking } from 'react-native';

import { formatPercentChange, formatPriceUsd } from '@/features/discover/domain/formatters';
import { tokenBookmarksService } from '@/services/token/tokenBookmarksService';
import { useNotification } from '@/shared/providers/NotificationProvider';
import { tokenRepository } from '../data/tokenRepository';
import { generateCandles } from '../domain/candleHelpers';
import type { ChartMode, TimeframeOption, TokenDetails } from '../domain/tokenTypes';

export function useTokenDetails(tokenId: string) {
  const router = useRouter();
  const { showSuccess, showWarning } = useNotification();

  const resolvedMint = useMemo(
    () => tokenRepository.resolveMint(tokenId || 'sol'),
    [tokenId],
  );

  const [activeTimeframe, setActiveTimeframe] = useState<TimeframeOption>('24H');
  const [chartMode, setChartMode] = useState<ChartMode>('candles');
  const [scrubbedPrice, setScrubbedPrice] = useState<number | null>(null);

  const [token, setToken] = useState<TokenDetails>(
    () =>
      tokenRepository.getCachedTokenDetails(resolvedMint, '24H') ??
      tokenRepository.createPlaceholder(resolvedMint),
  );

  const [isLoading, setIsLoading] = useState(
    () => tokenRepository.getCachedTokenDetails(resolvedMint, '24H') === undefined,
  );

  const [isChartLoading, setIsChartLoading] = useState(
    () => tokenRepository.getCachedTokenDetails(resolvedMint, '24H') === undefined,
  );

  const [error, setError] = useState<string | null>(null);

  const [isBookmarked, setIsBookmarked] = useState<boolean>(() =>
    tokenBookmarksService.isBookmarked(resolvedMint),
  );

  const requestRef = useRef(0);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const loadToken = useCallback(
    async (mint: string, timeframe: TimeframeOption, forceRefresh = false) => {
      const requestId = ++requestRef.current;
      const cached = tokenRepository.getCachedTokenDetails(mint, timeframe);

      if (cached !== undefined && !forceRefresh) {
        setToken(cached);
        setIsLoading(false);
        setIsChartLoading(false);
        setError(null);
      } else {
        setIsChartLoading(true);

        if (tokenRef.current.id !== mint) {
          setToken(tokenRepository.createPlaceholder(mint));
          setIsLoading(true);
        }
      }

      try {
        const fresh = await tokenRepository.fetchTokenDetails(mint, timeframe, {
          forceRefresh,
          previous: tokenRef.current.id === mint ? tokenRef.current : undefined,
        });

        if (requestRef.current === requestId) {
          setToken(fresh);
          setError(null);

          if (tokenBookmarksService.isBookmarked(fresh.id)) {
            tokenBookmarksService.updateBookmarkPrices([
              {
                id: fresh.id,
                priceUsd: fresh.priceUsd,
                priceChangePercent: fresh.changePercent,
              },
            ]);
          }
        }
      } catch (cause: unknown) {
        console.warn('[useTokenDetails] Failed to load token details:', cause);

        if (requestRef.current === requestId && cached === undefined) {
          setError(cause instanceof Error ? cause.message : 'Unable to load token details.');
        }
      } finally {
        if (requestRef.current === requestId) {
          setIsLoading(false);
          setIsChartLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    setIsBookmarked(tokenBookmarksService.isBookmarked(resolvedMint));

    return tokenBookmarksService.subscribe(() => {
      setIsBookmarked(tokenBookmarksService.isBookmarked(resolvedMint));
    });
  }, [resolvedMint]);

  useEffect(() => {
    setScrubbedPrice(null);
    void loadToken(resolvedMint, activeTimeframe);
  }, [resolvedMint, activeTimeframe, loadToken]);

  const activeHistory = useMemo(() => {
    return token.history[activeTimeframe] ?? token.history['24H'] ?? [0, 0];
  }, [token, activeTimeframe]);

  const activeCandles = useMemo(() => {
    const serverCandles = token.candles?.[activeTimeframe];

    if (serverCandles && serverCandles.length > 0) {
      return serverCandles;
    }

    return generateCandles(activeHistory, 24);
  }, [token, activeTimeframe, activeHistory]);

  const initialPrice = activeHistory[0] ?? token.priceUsd;
  const currentPrice = scrubbedPrice ?? token.priceUsd;

  const currentChangePercent = useMemo(() => {
    if (scrubbedPrice !== null && initialPrice > 0) {
      return ((scrubbedPrice - initialPrice) / initialPrice) * 100;
    }

    return token.changePercent;
  }, [scrubbedPrice, initialPrice, token.changePercent]);

  const currentChangeAmount = useMemo(() => {
    if (scrubbedPrice !== null) {
      return scrubbedPrice - initialPrice;
    }

    return token.changeAmountUsd;
  }, [scrubbedPrice, initialPrice, token.changeAmountUsd]);

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/portfolio');
    }
  }, [router]);

  const handleTrade = useCallback(() => {
    const isNativeSol =
      token.id === 'So11111111111111111111111111111111111111112' ||
      token.ticker.replace(/^\$/u, '').toUpperCase() === 'SOL';

    // SAFETY: Expo Router typegen will register swap route params
    router.push({
      pathname: '/(app)/swap',
      params: isNativeSol
        ? { inputToken: 'SOL', outputToken: 'USDC' }
        : {
            inputToken: 'SOL',
            outputMint: token.id,
            outputSymbol: token.ticker,
            outputName: token.name,
            outputIconUrl: token.iconUrl ?? '',
            outputPriceUsd:
              Number.isFinite(token.priceUsd) && token.priceUsd > 0
                ? String(token.priceUsd)
                : '',
          },
    } as never);
  }, [router, token.iconUrl, token.id, token.name, token.priceUsd, token.ticker]);

  const handleAskAi = useCallback(() => {
    // SAFETY: Expo Router typegen will register chat route params
    router.push({
      pathname: '/(app)/chat',
      params: {
        tokenAddress: token.id,
        tokenSymbol: token.ticker.replace(/^\$/u, ''),
        tokenName: token.name,
        tokenPrice: formatPriceUsd(token.priceUsd),
        tokenPriceChange: formatPercentChange(token.changePercent),
        tokenMarketCap: token.stats.mcap,
        tokenIconUrl: token.iconUrl ?? '',
      },
    } as never);
  }, [
    router,
    token.changePercent,
    token.iconUrl,
    token.id,
    token.name,
    token.priceUsd,
    token.stats.mcap,
    token.ticker,
  ]);

  const handleOpenLink = useCallback(
    async (url?: string) => {
      if (!url) {
        return;
      }

      try {
        const supported = await Linking.canOpenURL(url);

        if (supported) {
          await Linking.openURL(url);
        } else {
          showSuccess('Link', `Opening ${url}`);
        }
      } catch (err: unknown) {
        console.warn(
          `[useTokenDetails] Could not open URL ${url}:`,
          err instanceof Error ? err.message : String(err),
        );
        showWarning('Link', `Could not open ${url}`);
      }
    },
    [showSuccess, showWarning],
  );

  const handleToggleBookmark = useCallback(() => {
    const ticker = token.ticker.replace(/^\$/u, '') || token.name;

    const next = tokenBookmarksService.toggleBookmark({
      id: token.id,
      name: token.name,
      ticker,
      iconUri: token.iconUrl,
      priceUsd: token.priceUsd,
      priceChangePercent: token.changePercent,
      marketCap: 0,
    });

    setIsBookmarked(next);
  }, [token.changePercent, token.iconUrl, token.id, token.name, token.priceUsd, token.ticker]);

  const retry = useCallback(() => {
    void loadToken(resolvedMint, activeTimeframe, true);
  }, [loadToken, resolvedMint, activeTimeframe]);

  const selectTimeframe = useCallback(
    (nextTf: TimeframeOption) => {
      if (nextTf === activeTimeframe) {
        return;
      }

      const cached = tokenRepository.getCachedTokenDetails(resolvedMint, nextTf);

      setActiveTimeframe(nextTf);
      setScrubbedPrice(null);

      if (cached !== undefined) {
        setToken(cached);
        setIsChartLoading(false);
      } else {
        setIsChartLoading(true);
      }
    },
    [activeTimeframe, resolvedMint],
  );

  return {
    token,
    isBookmarked,
    isLoading,
    isChartLoading,
    error,
    retry,
    activeTimeframe,
    setActiveTimeframe: selectTimeframe,
    chartMode,
    setChartMode,
    activeHistory,
    activeCandles,
    currentPrice,
    currentChangePercent,
    currentChangeAmount,
    setScrubbedPrice,
    handleGoBack,
    handleToggleBookmark,
    handleTrade,
    handleAskAi,
    handleOpenLink,
  };
}
