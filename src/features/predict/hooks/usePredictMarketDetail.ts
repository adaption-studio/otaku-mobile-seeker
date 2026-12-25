import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  fetchPredictMarketHistory,
  type PredictSide,
} from '@/services/prediction/predictionApi';
import { buildLiveChartDataFromHistory } from '../data/predictMarketMapper';
import { predictRepository } from '../data/predictRepository';
import type {
  ExtendedPredictMarketDetail,
  PredictOutcomeItem,
  PredictTimeframe,
  PredictTimeframeChartData,
} from '../domain/predictTypes';

export type UsePredictMarketDetailReturn = {
  market: ExtendedPredictMarketDetail | null;
  selectedTimeframe: PredictTimeframe;
  activeChartData: PredictTimeframeChartData | null;
  isFavorite: boolean;
  isLoading: boolean;
  isSubmitting: boolean;
  error: string | null;
  orderError: string | null;
  isExpanded: boolean;
  selectedOutcome: PredictOutcomeItem | null;
  isOrderModalVisible: boolean;
  toggleExpand: () => void;
  toggleFavorite: () => void;
  selectTimeframe: (tf: PredictTimeframe) => void;
  openOrderModal: (outcome: PredictOutcomeItem) => void;
  closeOrderModal: () => void;
  submitOrder: (outcome: PredictOutcomeItem, amountUsdc: string) => Promise<boolean>;
  refresh: () => Promise<void>;
};

export function usePredictMarketDetail(marketId: string): UsePredictMarketDetailReturn {
  const [market, setMarket] = useState<ExtendedPredictMarketDetail | null>(null);
  const [selectedTimeframe, setSelectedTimeframe] = useState<PredictTimeframe>('ALL');

  const [liveChartsByTf, setLiveChartsByTf] = useState<
    Partial<Record<PredictTimeframe, PredictTimeframeChartData>>
  >({});

  const fetchedHistoryKeysRef = useRef<Set<string>>(new Set());
  const [isFavorite, setIsFavorite] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedOutcome, setSelectedOutcome] = useState<PredictOutcomeItem | null>(null);
  const [isOrderModalVisible, setIsOrderModalVisible] = useState(false);

  const load = useCallback(async () => {
    if (!marketId) {
      setError('Market ID is required.');
      setIsLoading(false);

      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const data = await predictRepository.getMarket(marketId);

      fetchedHistoryKeysRef.current.clear();
      setLiveChartsByTf({});
      setMarket(data);
      setSelectedTimeframe(data.defaultTimeframe);
      setIsFavorite(predictRepository.isFavorite(data.id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load market details.');
    } finally {
      setIsLoading(false);
    }
  }, [marketId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!market || market.outcomes.length === 0) {
      return;
    }

    const tf: '1D' | '1W' | '1M' | 'ALL' =
      selectedTimeframe === '1D' ||
      selectedTimeframe === '1W' ||
      selectedTimeframe === '1M' ||
      selectedTimeframe === 'ALL'
        ? selectedTimeframe
        : 'ALL';

    const topOutcomeIds = market.outcomes
      .slice(0, 3)
      .map((item) => item.marketId ?? item.id)
      .filter((id) => id.length > 0 && id !== 'yes' && id !== 'no');

    const cacheKey = `${market.id}:${tf}:${topOutcomeIds.join(',')}`;

    if (fetchedHistoryKeysRef.current.has(cacheKey)) {
      return;
    }

    fetchedHistoryKeysRef.current.add(cacheKey);
    let cancelled = false;

    void fetchPredictMarketHistory(market.id, tf, topOutcomeIds)
      .then((history) => {
        if (cancelled) {
          return;
        }

        const chartData = buildLiveChartDataFromHistory(history, market.outcomes);

        if (chartData !== null) {
          setLiveChartsByTf((prev) => ({ ...prev, [tf]: chartData }));
        }
      })
      .catch(() => {
        // Keep baseline chart silently if history endpoint is temporarily unavailable.
      });

    return () => {
      cancelled = true;
    };
  }, [market, selectedTimeframe]);

  const activeChartData = useMemo<PredictTimeframeChartData | null>(() => {
    if (!market) {
      return null;
    }

    const liveChart = liveChartsByTf[selectedTimeframe];

    if (liveChart !== undefined) {
      return liveChart;
    }

    const found = market.charts.find((c) => c.timeframe === selectedTimeframe);

    return found ?? market.charts[0] ?? null;
  }, [market, selectedTimeframe, liveChartsByTf]);

  const toggleExpand = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  const handleToggleFavorite = useCallback(() => {
    if (!market) {
      return;
    }

    const nextState = predictRepository.toggleFavorite(market.id);
    setIsFavorite(nextState);
  }, [market]);

  const selectTimeframe = useCallback((tf: PredictTimeframe) => {
    setSelectedTimeframe(tf);
  }, []);

  const openOrderModal = useCallback((outcome: PredictOutcomeItem) => {
    setSelectedOutcome(outcome);
    setOrderError(null);
    setIsOrderModalVisible(true);
  }, []);

  const closeOrderModal = useCallback(() => {
    setIsOrderModalVisible(false);
    setSelectedOutcome(null);
    setOrderError(null);
  }, []);

  const submitOrder = useCallback(
    async (outcome: PredictOutcomeItem, amountUsdc: string): Promise<boolean> => {
      if (!market) {
        return false;
      }

      setIsSubmitting(true);
      setOrderError(null);

      try {
        const targetMarketId = outcome.marketId ?? market.id;

        const side: PredictSide =
          outcome.side ?? (outcome.id === 'no' || outcome.id === 'down' ? 'no' : 'yes');

        await predictRepository.buy({
          marketId: targetMarketId,
          side,
          amountUsdc,
        });

        setIsOrderModalVisible(false);

        return true;
      } catch (err: unknown) {
        setOrderError(err instanceof Error ? err.message : 'Failed to place prediction order.');

        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [market],
  );

  return {
    market,
    selectedTimeframe,
    activeChartData,
    isFavorite,
    isLoading,
    isSubmitting,
    error,
    orderError,
    isExpanded,
    selectedOutcome,
    isOrderModalVisible,
    toggleExpand,
    toggleFavorite: handleToggleFavorite,
    selectTimeframe,
    openOrderModal,
    closeOrderModal,
    submitOrder,
    refresh: load,
  };
}
