import { useEffect, useSyncExternalStore } from 'react';

import {
  deleteAiMemory,
  fetchAiMemory,
  putAiMemory,
  type AiMemoryEntry,
  type AiMemorySnapshot,
} from './memoryApi';

const STALE_TIME_MS = 30_000;

export interface AiMemoryStoreState {
  readonly count: number;
  readonly entries: readonly AiMemoryEntry[];
  readonly isLoading: boolean;
  readonly hasLoaded: boolean;
  readonly lastUpdatedAt: number;
  readonly errorMessage: string | null;
}

const listeners = new Set<() => void>();

let state: AiMemoryStoreState = {
  count: 0,
  entries: [],
  isLoading: false,
  hasLoaded: false,
  lastUpdatedAt: 0,
  errorMessage: null,
};

let inFlightRefresh: Promise<AiMemorySnapshot> | null = null;

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function setState(patch: Partial<AiMemoryStoreState>): void {
  state = { ...state, ...patch };
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): AiMemoryStoreState {
  return state;
}

export async function refreshAiMemory(options?: {
  readonly force?: boolean;
}): Promise<AiMemorySnapshot> {
  const force = options?.force === true;
  const isFresh = state.hasLoaded && Date.now() - state.lastUpdatedAt < STALE_TIME_MS;

  if (!force && isFresh) {
    return { count: state.count, entries: state.entries };
  }

  if (inFlightRefresh !== null) {
    return await inFlightRefresh;
  }

  setState({ isLoading: true, errorMessage: null });

  const requestPromise = fetchAiMemory()
    .then((snapshot) => {
      setState({
        count: snapshot.count,
        entries: snapshot.entries,
        isLoading: false,
        hasLoaded: true,
        lastUpdatedAt: Date.now(),
        errorMessage: null,
      });

      return snapshot;
    })
    .catch((error) => {
      const message = error instanceof Error ? error.message : 'Unable to load AI memory.';

      console.warn('[aiMemoryStore] Refresh failed:', message);
      setState({
        isLoading: false,
        errorMessage: message,
      });

      return { count: state.count, entries: state.entries };
    })
    .finally(() => {
      inFlightRefresh = null;
    });

  inFlightRefresh = requestPromise;

  return await requestPromise;
}

export async function saveAiMemoryEntry(
  key: string,
  value: string,
): Promise<AiMemorySnapshot> {
  const updated = await putAiMemory(key, value);

  setState({
    count: updated.count,
    entries: updated.entries,
    hasLoaded: true,
    lastUpdatedAt: Date.now(),
    errorMessage: null,
  });

  return updated;
}

export async function removeAiMemoryEntry(key?: string): Promise<boolean> {
  const cleared = await deleteAiMemory(key);

  if (key === undefined) {
    setState({
      count: 0,
      entries: [],
      hasLoaded: true,
      lastUpdatedAt: Date.now(),
      errorMessage: null,
    });
  } else {
    const remaining = state.entries.filter((entry) => entry.key !== key);

    setState({
      count: remaining.length,
      entries: remaining,
      hasLoaded: true,
      lastUpdatedAt: Date.now(),
      errorMessage: null,
    });
  }

  return cleared;
}

export function useAiMemory(options?: { readonly autoRefresh?: boolean }): AiMemoryStoreState {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const autoRefresh = options?.autoRefresh !== false;

  useEffect(() => {
    if (autoRefresh) {
      void refreshAiMemory();
    }
  }, [autoRefresh]);

  return snapshot;
}
