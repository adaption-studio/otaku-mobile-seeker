import { AppState, type AppStateStatus } from 'react-native';

import { Env } from '@/config/environment';
import { parseJsonBody } from '@/services/api/json';
import { sessionStore } from '@/services/auth/sessionStore';
import { requestQueue } from '@/services/queue/requestQueue';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

/**
 * Wallet realtime WebSocket client.
 *
 * Replaces backend polling: authenticates with the wallet access token via the
 * `Authorization: Bearer` handshake header, subscribes to the user's watched
 * wallets, and reconnects with exponential backoff + jitter. The last event id
 * is persisted so missed events replay after an app restart. Emits typed wallet
 * events (`wallet.portfolio.invalidate`) to subscribers.
 */
export type WalletRealtimeEvent = {
  id?: string;
  type?: string;
  eventType?: string;
  status?: string;
  signature?: string;
  address?: string;
  network?: string;
  timestamp?: number;
};

type WalletRealtimeListener = (event: WalletRealtimeEvent) => void;

type WalletRealtimeStatusListener = (connected: boolean) => void;

const RECONNECT_BASE_MS = 1_000;

const RECONNECT_MAX_MS = 30_000;

const HEARTBEAT_INTERVAL_MS = 25_000;

type ReactNativeWebSocketOptions = { headers?: Record<string, string> };

/**
 * SAFETY: React Native's WebSocket accepts a third options argument with
 * request headers (the DOM constructor has no such parameter). This assignment
 * keeps the standard call signature while allowing `Authorization: Bearer`.
 */
const WebSocketWithHeaders: new (
  url: string,
  protocols?: string[],
  options?: ReactNativeWebSocketOptions,
) => WebSocket = WebSocket;

function realtimeUrl(lastEventId: string | null): string {
  const base = Env.apiBaseUrl.replace(/^http/, 'ws');
  const url = `${base}/api/v1/realtime/wallet`;

  return lastEventId === null ? url : `${url}?lastEventId=${encodeURIComponent(lastEventId)}`;
}

class WalletRealtimeClient {
  #socket: WebSocket | null = null;
  #token: string | null = null;
  #lastEventId: string | null = null;
  #listeners = new Set<WalletRealtimeListener>();
  #statusListeners = new Set<WalletRealtimeStatusListener>();
  #reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  #heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  #attempt = 0;
  #stopped = true;
  #paused = false;

  constructor() {
    // Benchmark: MetaMask disconnects the backend socket on background and
    // reconnects on foreground to save battery/network. Mirror that lifecycle.
    AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'background') {
        this.#pause();
      } else if (state === 'active') {
        this.#resume();
      }
    });
  }

  /** Connects (or reconnects) with a wallet access token. Idempotent per token. */
  connect(token: string): void {
    this.#token = token;
    this.#stopped = false;
    this.#paused = false;

    if (this.#lastEventId === null) {
      this.#lastEventId = nonSecretStorage.getString(StorageKeys.realtimeLastEventId) ?? null;
    }

    if (this.#socket !== null) {
      return;
    }

    this.#open();
  }

  disconnect(): void {
    this.#stopped = true;
    this.#token = null;
    this.#clearTimers();

    if (this.#socket !== null) {
      const socket = this.#socket;
      this.#socket = null;

      try {
        socket.close();
      } catch (cause: unknown) {
        console.warn('[WalletRealtime] Failed to close socket:', cause);
      }
    }

    this.#emitStatus(false);
  }

  isConnected(): boolean {
    return this.#socket !== null && this.#socket.readyState === WebSocket.OPEN;
  }

  subscribe(listener: WalletRealtimeListener): () => void {
    this.#listeners.add(listener);

    return () => {
      this.#listeners.delete(listener);
    };
  }

  subscribeStatus(listener: WalletRealtimeStatusListener): () => void {
    this.#statusListeners.add(listener);

    return () => {
      this.#statusListeners.delete(listener);
    };
  }

  #emitStatus(connected: boolean): void {
    for (const listener of this.#statusListeners) {
      try {
        listener(connected);
      } catch (cause: unknown) {
        console.error('[WalletRealtime] Status listener error:', cause);
      }
    }
  }

  #open(): void {
    // Benchmark: MetaMask fetches a fresh bearer token on every connection
    // attempt (the access token rotates on 401). Prefer the current session
    // token over the one captured at `connect()` time.
    const token = sessionStore.getAccessToken() ?? this.#token;

    if (this.#stopped || this.#paused || token === null) {
      return;
    }

    try {
      const socket = new WebSocketWithHeaders(realtimeUrl(this.#lastEventId), undefined, {
        headers: { Authorization: `Bearer ${token}` },
      });

      this.#socket = socket;

      socket.onopen = () => {
        this.#attempt = 0;
        this.#startHeartbeat();
        this.#emitStatus(true);

        // A fresh connection is the ideal moment to flush queued offline mutations.
        void requestQueue.processPendingRequests().catch((cause: unknown) => {
          console.warn('[WalletRealtime] Offline queue flush failed:', cause);
        });
      };

      socket.onmessage = (event) => {
        this.#handleMessage(String(event.data));
      };

      socket.onerror = (event) => {
        // Never swallow transport errors in a financial app: surface them.
        console.error('[WalletRealtime] Socket error:', event.type, 'attempt', this.#attempt);
        this.#emitStatus(false);
      };

      socket.onclose = () => {
        this.#socket = null;
        this.#clearHeartbeat();
        this.#emitStatus(false);
        this.#scheduleReconnect();
      };
    } catch (cause: unknown) {
      console.warn('[WalletRealtime] Failed to open socket:', cause);
      this.#scheduleReconnect();
    }
  }

  #handleMessage(raw: string): void {
    // The server replies to heartbeats with a raw "pong" frame.
    if (raw === 'pong') {
      return;
    }

    let message: WalletRealtimeEvent;

    try {
      message = parseJsonBody<WalletRealtimeEvent>(raw);
    } catch (cause: unknown) {
      console.warn('[WalletRealtime] Dropped non-JSON frame:', cause);

      return;
    }

    if (message.id !== undefined) {
      this.#lastEventId = message.id;
      nonSecretStorage.setString(StorageKeys.realtimeLastEventId, message.id);
    }

    for (const listener of this.#listeners) {
      try {
        listener(message);
      } catch (cause: unknown) {
        console.error('[WalletRealtime] Listener error:', cause);
      }
    }
  }

  #scheduleReconnect(): void {
    if (this.#stopped || this.#paused || this.#reconnectTimer !== null) {
      return;
    }

    const base = Math.min(RECONNECT_BASE_MS * Math.pow(2, this.#attempt), RECONNECT_MAX_MS);
    const delay = base + Math.random() * 500;
    this.#attempt++;

    this.#reconnectTimer = setTimeout(() => {
      this.#reconnectTimer = null;
      this.#open();
    }, delay);
  }

  /** Background: pause (close the socket, no reconnection) to save battery/network. */
  #pause(): void {
    if (this.#stopped || this.#paused) {
      return;
    }

    this.#paused = true;
    this.#clearTimers();

    if (this.#socket !== null) {
      const socket = this.#socket;
      this.#socket = null;

      try {
        socket.close();
      } catch (cause: unknown) {
        console.warn('[WalletRealtime] Failed to close socket on background:', cause);
      }
    }

    this.#emitStatus(false);
  }

  /** Foreground: resume the connection if a session token is still available. */
  #resume(): void {
    if (this.#stopped || !this.#paused) {
      return;
    }

    this.#paused = false;
    this.#open();
  }

  #startHeartbeat(): void {
    this.#clearHeartbeat();
    this.#heartbeatTimer = setInterval(() => {
      if (this.#socket !== null && this.#socket.readyState === WebSocket.OPEN) {
        this.#socket.send('ping');
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  #clearHeartbeat(): void {
    if (this.#heartbeatTimer !== null) {
      clearInterval(this.#heartbeatTimer);
      this.#heartbeatTimer = null;
    }
  }

  #clearTimers(): void {
    this.#clearHeartbeat();

    if (this.#reconnectTimer !== null) {
      clearTimeout(this.#reconnectTimer);
      this.#reconnectTimer = null;
    }
  }
}

export const walletRealtimeClient = new WalletRealtimeClient();
