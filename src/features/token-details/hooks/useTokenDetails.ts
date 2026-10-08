import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Linking } from 'react-native';

import { useNotification } from '@/shared/providers/NotificationProvider';
import { tokenRepository } from '../data/tokenRepository';
import type { ChartMode, TimeframeOption, TokenDetails } from '../domain/tokenTypes';

export function useTokenDetails(tokenId: string) {
  const router = useRouter();
  const { showSuccess, showInfo } = useNotification();

  const token: TokenDetails = useMemo(() => {
    return tokenRepository.getTokenDetails(tokenId || 'bonke');
  }, [tokenId]);

  const [activeTimeframe, setActiveTimeframe] = useState<TimeframeOption>('1H');
  const [chartMode, setChartMode] = useState<ChartMode>('line');
  const [scrubbedPrice, setScrubbedPrice] = useState<number | null>(null);

  const activeHistory = useMemo(() => {
    return token.history[activeTimeframe] ?? token.history['1H'];
  }, [token, activeTimeframe]);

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
    showSuccess('Trade Selected', `Ready to swap or trade ${token.ticker}`);
  }, [showSuccess, token.ticker]);

  const handleAskAi = useCallback(() => {
    showInfo('Ask AI', `Opening AI conversation about ${token.name}`);
    router.push('/(app)/(tabs)/ai');
  }, [showInfo, router, token.name]);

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
          showInfo('Link', `Opening ${url}`);
        }
      } catch {
        showInfo('Link', `Could not open ${url}`);
      }
    },
    [showInfo],
  );

  return {
    token,
    activeTimeframe,
    setActiveTimeframe,
    chartMode,
    setChartMode,
    activeHistory,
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
