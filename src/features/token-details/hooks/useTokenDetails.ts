import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Linking } from 'react-native';

import { useNotification } from '@/shared/providers/NotificationProvider';
import { tokenRepository } from '../data/tokenRepository';
import {
  FIGMA_DEFAULT_CANDLES,
  generateCandles,
} from '../domain/candleHelpers';
import type { ChartMode, TimeframeOption, TokenDetails } from '../domain/tokenTypes';

export function useTokenDetails(tokenId: string) {
  const router = useRouter();
  const { showSuccess, showWarning } = useNotification();

  const token: TokenDetails = useMemo(() => {
    return tokenRepository.getTokenDetails(tokenId || 'bonke');
  }, [tokenId]);

  const [activeTimeframe, setActiveTimeframe] = useState<TimeframeOption>('1H');
  const [chartMode, setChartMode] = useState<ChartMode>('candles');
  const [scrubbedPrice, setScrubbedPrice] = useState<number | null>(null);

  const activeHistory = useMemo(() => {
    return token.history[activeTimeframe] ?? token.history['1H'];
  }, [token, activeTimeframe]);

  const activeCandles = useMemo(() => {
    if (token.candles && token.candles[activeTimeframe]) {
      return token.candles[activeTimeframe];
    }

    if (activeTimeframe === '1H') {
      return FIGMA_DEFAULT_CANDLES;
    }

    return generateCandles(activeHistory, 38);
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
    // SAFETY: Expo Router typegen will register swap route params
    router.push({
      pathname: '/(app)/swap',
      params: { inputToken: token.ticker },
    } as any);
  }, [router, token.ticker]);

  const handleAskAi = useCallback(() => {
    // SAFETY: Expo Router typegen will register chat route params
    router.push({
      pathname: '/(app)/chat',
      params: {
        tokenAddress: token.id,
        tokenSymbol: token.ticker,
        tokenName: token.name,
        tokenPrice: token.priceUsd,
        tokenPriceChange: String(token.changePercent),
        tokenMarketCap: token.stats.mcap,
        tokenIconUrl: '',
      },
    } as any);
  }, [router, token.changePercent, token.id, token.name, token.priceUsd, token.stats.mcap, token.ticker]);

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
          err instanceof Error ? err.message : String(err)
        );
        showWarning('Link', `Could not open ${url}`);
      }
    },
    [showSuccess, showWarning],
  );

  return {
    token,
    activeTimeframe,
    setActiveTimeframe,
    chartMode,
    setChartMode,
    activeHistory,
    activeCandles,
    currentPrice,
    currentChangePercent,
    currentChangeAmount,
    setScrubbedPrice,
    handleGoBack,
    handleTrade,
    handleAskAi,
    handleOpenLink,
  };
}
