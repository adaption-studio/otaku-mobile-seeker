import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

export function hasInternetConnectivity(state: NetInfoState | null): boolean {
  if (!state) return false;

  if (state.isConnected === false) return false;

  if (state.isInternetReachable === false) return false;

  return state.isInternetReachable ?? state.isConnected ?? false;
}

type ConnectivityListener = (isOnline: boolean, state: NetInfoState) => void;

class ConnectivityAdapter {
  #lastState: NetInfoState | null = null;
  #listeners = new Set<ConnectivityListener>();
  #unsubscribeNetInfo?: () => void;
  #initialized = false;

  constructor() {
    this.#initialize();
  }

  #initialize(): void {
    if (this.#initialized) return;
    this.#initialized = true;

    try {
      this.#unsubscribeNetInfo = NetInfo.addEventListener((state) => {
        this.#handleStateChange(state);
      });

      NetInfo.fetch()
        .then((state) => {
          this.#handleStateChange(state);
        })
        .catch((error: Error) => {
          console.warn('[ConnectivityAdapter] Initial fetch failed:', error);
        });
    } catch (error: unknown) {
      console.warn('[ConnectivityAdapter] NetInfo initialization error:', error);
    }
  }

  #handleStateChange(state: NetInfoState): void {
    const previousOnline = hasInternetConnectivity(this.#lastState);
    this.#lastState = state;
    const currentOnline = hasInternetConnectivity(state);

    if (previousOnline !== currentOnline || this.#listeners.size > 0) {
      for (const listener of this.#listeners) {
        try {
          listener(currentOnline, state);
        } catch (listenerError: unknown) {
          console.error('[ConnectivityAdapter] Listener invocation error:', listenerError);
        }
      }
    }
  }

  /**
   * Returns whether the device currently has active internet connectivity.
   */
  isOnline(): boolean {
    return hasInternetConnectivity(this.#lastState);
  }

  /**
   * Actively queries the network state and returns whether internet is reachable.
   */
  async checkConnectivity(): Promise<boolean> {
    try {
      const state = await NetInfo.fetch();
      this.#handleStateChange(state);

      return hasInternetConnectivity(state);
    } catch (error: unknown) {
      console.error('[ConnectivityAdapter] Active connectivity check error:', error);

      return false;
    }
  }

  /**
   * Retrieves full NetInfo state.
   */
  async getNetworkState(): Promise<NetInfoState> {
    try {
      const state = await NetInfo.fetch();
      this.#handleStateChange(state);

      return state;
    } catch (error: unknown) {
      console.error('[ConnectivityAdapter] getNetworkState error:', error);
      throw error;
    }
  }

  /**
   * Subscribes to internet connectivity changes. Returns an unsubscribe function.
   */
  subscribe(listener: ConnectivityListener): () => void {
    this.#listeners.add(listener);

    // Immediately notify listener of current known state if available
    if (this.#lastState) {
      try {
        listener(this.isOnline(), this.#lastState);
      } catch (err: unknown) {
        console.error('[ConnectivityAdapter] Immediate listener notify error:', err);
      }
    }

    return () => {
      this.#listeners.delete(listener);
    };
  }

  /**
   * Cleans up native event listeners (primarily for testing or service teardown).
   */
  destroy(): void {
    this.#unsubscribeNetInfo?.();
    this.#unsubscribeNetInfo = undefined;
    this.#listeners.clear();
    this.#initialized = false;
  }
}

export const connectivityAdapter = new ConnectivityAdapter();
