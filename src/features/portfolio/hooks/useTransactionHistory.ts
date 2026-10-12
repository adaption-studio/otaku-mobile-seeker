import { useCallback, useEffect, useState } from 'react';

import { walletRealtimeClient } from '@/services/realtime/walletRealtimeClient';
import { fetchTransactionHistory } from '../data/historyRepository';
import type { Transaction } from '../domain/historyTypes';

const PAGE_SIZE = 20;

/** Coalesce bursty realtime events into a single refresh. */
const REALTIME_REFRESH_DEBOUNCE_MS = 1_500;

export type UseTransactionHistoryReturn = {
  transactions: Transaction[];
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
};

/** Paginated transaction history backed by the wallet API. */
export function useTransactionHistory(): UseTransactionHistoryReturn {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const page = await fetchTransactionHistory(PAGE_SIZE);
      setTransactions(page.data);
      setCursor(page.nextCursor);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Failed to load transaction history.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (cursor === null || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);

    try {
      const page = await fetchTransactionHistory(PAGE_SIZE, cursor);
      setTransactions((prev) => [...prev, ...page.data]);
      setCursor(page.nextCursor);
    } catch (cause: unknown) {
      console.warn('[useTransactionHistory] Failed to load more:', cause);
    } finally {
      setIsLoadingMore(false);
    }
  }, [cursor, isLoadingMore]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Auto-refresh when the wallet transacts — debounced so bursts never thrash the UI.
  useEffect(() => {
    let scheduled: ReturnType<typeof setTimeout> | null = null;

    const unsubscribe = walletRealtimeClient.subscribe((event) => {
      if (event.type !== 'wallet.portfolio.invalidate' && event.status !== 'confirmed') {
        return;
      }

      if (scheduled !== null) {
        return;
      }

      scheduled = setTimeout(() => {
        scheduled = null;
        void refresh();
      }, REALTIME_REFRESH_DEBOUNCE_MS);
    });

    return () => {
      if (scheduled !== null) {
        clearTimeout(scheduled);
      }

      unsubscribe();
    };
  }, [refresh]);

  return {
    transactions,
    isLoading,
    isLoadingMore,
    error,
    hasMore: cursor !== null,
    refresh,
    loadMore,
  };
}
