import { Env } from '@/config/environment';
import { parseJsonBody } from '@/services/api/json';

/**
 * Wallet realtime WebSocket client.
 *
 * Replaces backend polling: authenticates with the wallet access token as an
 * `otaku.<jwt>` subprotocol, subscribes to the user's watched wallets, and
 * reconnects with exponential backoff + jitter. Emits typed wallet events
 * (`wallet.portfolio.invalidate`) to subscribers.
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

  /** Connects (or reconnects) with a wallet access token. Idempotent per token. */
  connect(token: string): void {
    this.#token = token;
    this.#stopped = false;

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
    if (this.#stopped || this.#token === null) {
      return;
    }

    try {
      const socket = new WebSocket(realtimeUrl(this.#lastEventId), [`otaku.${this.#token}`]);
      this.#socket = socket;

      socket.onopen = () => {
        this.#attempt = 0;
        this.#startHeartbeat();
        this.#emitStatus(true);
      };

      socket.onmessage = (event) => {
        this.#handleMessage(String(event.data));
      };

      socket.onerror = () => {
        // The close handler drives reconnection; nothing to do here.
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
    if (this.#stopped || this.#reconnectTimer !== null) {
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
