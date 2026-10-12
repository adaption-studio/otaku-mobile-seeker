import { useCallback, useEffect, useMemo, useState } from 'react';

import type { PredictPosition, PredictSide } from '@/services/prediction/predictionApi';
import { predictRepository } from '../data/predictRepository';
import type { ExtendedPredictMarketDetail } from '../domain/predictTypes';

export type UsePredictMarketReturn = {
  market: ExtendedPredictMarketDetail | null;
  position: PredictPosition | null;
  isLoading: boolean;
  isSubmitting: boolean;
  error: string | null;
  buy: (side: PredictSide, amountUsdc: string) => Promise<boolean>;
  refresh: () => Promise<void>;
};

export function usePredictMarket(marketId: string): UsePredictMarketReturn {
  const [market, setMarket] = useState<ExtendedPredictMarketDetail | null>(null);
  const [positions, setPositions] = useState<PredictPosition[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (marketId.length === 0) {
      setError('No prediction market was provided.');

      return;
    }

    setIsLoading(true);

    try {
      const [nextMarket, nextPositions] = await Promise.all([
        predictRepository.getMarket(marketId),
        predictRepository.getPositions().catch(() => []),
      ]);

      setMarket(nextMarket);
      setPositions(nextPositions);
      setError(null);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Failed to load the prediction market.');
    } finally {
      setIsLoading(false);
    }
  }, [marketId]);

  useEffect(() => {
    void load();
  }, [load]);

  const position = useMemo(
    () => positions.find((candidate) => candidate.marketId === marketId) ?? null,
    [positions, marketId],
  );

  const buy = useCallback(
    async (side: PredictSide, amountUsdc: string): Promise<boolean> => {
      if (isSubmitting) {
        return false;
      }

      const amount = Number(amountUsdc);

      if (!Number.isFinite(amount) || amount <= 0) {
        setError('Enter an amount greater than zero.');

        return false;
      }

      setIsSubmitting(true);
      setError(null);

      try {
        await predictRepository.buy({ marketId, side, amountUsdc });
        await load();

        return true;
      } catch (cause: unknown) {
        setError(cause instanceof Error ? cause.message : 'The order could not be placed.');

        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [isSubmitting, marketId, load],
  );

  return { market, position, isLoading, isSubmitting, error, buy, refresh: load };
}
