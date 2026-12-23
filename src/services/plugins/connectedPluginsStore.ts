import { useEffect, useSyncExternalStore } from 'react';

import { fetchConnectedPlugins, type ConnectedPlugin } from './pluginApi';

const STALE_TIME_MS = 30_000;

export interface ConnectedPluginsStoreState {
  readonly plugins: readonly ConnectedPlugin[];
  readonly isLoading: boolean;
  readonly hasLoaded: boolean;
  readonly lastUpdatedAt: number;
  readonly errorMessage: string | null;
}

const listeners = new Set<() => void>();

let state: ConnectedPluginsStoreState = {
  plugins: [],
  isLoading: false,
  hasLoaded: false,
  lastUpdatedAt: 0,
  errorMessage: null,
};

let inFlightRefresh: Promise<readonly ConnectedPlugin[]> | null = null;

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function setState(patch: Partial<ConnectedPluginsStoreState>): void {
  state = { ...state, ...patch };
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ConnectedPluginsStoreState {
  return state;
}

/**
 * Deduplicated stale-while-revalidate refresh for connected MCP plugins.
 * Multiple screens (Chat, Settings, Connectors) share one cached snapshot
 * and one in-flight request.
 */
export async function refreshConnectedPlugins(options?: {
  readonly force?: boolean;
}): Promise<readonly ConnectedPlugin[]> {
  const force = options?.force === true;
  const isFresh = state.hasLoaded && Date.now() - state.lastUpdatedAt < STALE_TIME_MS;

  if (!force && isFresh) {
    return state.plugins;
  }

  if (inFlightRefresh !== null) {
    return await inFlightRefresh;
  }

  setState({ isLoading: true, errorMessage: null });

  const requestPromise = fetchConnectedPlugins()
    .then((plugins) => {
      setState({
        plugins,
        isLoading: false,
        hasLoaded: true,
        lastUpdatedAt: Date.now(),
        errorMessage: null,
      });

      return plugins;
    })
    .catch((error) => {
      const message =
        error instanceof Error ? error.message : 'Unable to load connected plugins.';

      console.warn('[connectedPluginsStore] Refresh failed:', message);
      setState({
        isLoading: false,
        errorMessage: message,
      });

      return state.plugins;
    })
    .finally(() => {
      inFlightRefresh = null;
    });

  inFlightRefresh = requestPromise;

  return await requestPromise;
}

export function setConnectedPluginsSnapshot(plugins: readonly ConnectedPlugin[]): void {
  setState({
    plugins,
    isLoading: false,
    hasLoaded: true,
    lastUpdatedAt: Date.now(),
    errorMessage: null,
  });
}

export function invalidateConnectedPlugins(): void {
  setState({ lastUpdatedAt: 0 });
}

export function useConnectedPlugins(options?: {
  readonly autoRefresh?: boolean;
}): ConnectedPluginsStoreState {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const autoRefresh = options?.autoRefresh !== false;

  useEffect(() => {
    if (autoRefresh) {
      void refreshConnectedPlugins();
    }
  }, [autoRefresh]);

  return snapshot;
}
