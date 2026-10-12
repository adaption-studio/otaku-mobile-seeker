import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { parseJsonBody } from '@/services/api/json';
import { getGamificationStats, type GamificationStats } from '@/services/gamification/gamificationApi';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

const STALE_MS = 60_000;

const DEFAULT_STATS: GamificationStats = {
  totalPoints: 0,
  totalTransactions: 0,
  rank: 0,
  tier: 'newcomer',
  transactionBreakdown: {},
  lastUpdated: 0,
};

function readCached(): GamificationStats | null {
  const raw = nonSecretStorage.getString(StorageKeys.gamificationStats);

  if (raw === undefined || raw.length === 0) {
    return null;
  }

  try {
    return parseJsonBody<GamificationStats>(raw);
  } catch (cause: unknown) {
    console.warn('[useGamificationStats] Failed to parse cached stats:', cause);

    return null;
  }
}

/**
 * Gamification stats with an MMKV cache-first render path (instant UI) and a
 * background refresh on mount + app foreground when stale. Never polls.
 */
export function useGamificationStats() {
  const [stats, setStats] = useState<GamificationStats>(() => readCached() ?? DEFAULT_STATS);
  const [isLoading, setIsLoading] = useState(() => readCached() === null);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;

    try {
      const next = await getGamificationStats();

      setStats(next);
      nonSecretStorage.setString(StorageKeys.gamificationStats, JSON.stringify(next));
      setError(null);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Failed to load stats.');
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active' && Date.now() - stats.lastUpdated > STALE_MS) {
        void refresh();
      }
    });

    return () => subscription.remove();
  }, [refresh, stats.lastUpdated]);

  return { stats, isLoading, error, refresh };
}
