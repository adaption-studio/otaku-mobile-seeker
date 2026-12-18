import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { Buffer } from 'buffer';
import { AppState, type AppStateStatus } from 'react-native';

import { Env } from '@/config/environment';
import { parseJsonBody } from '@/services/api/json';
import { refreshSessionWithQueue } from '@/services/auth/sessionRefresh';
import { sessionStore } from '@/services/auth/sessionStore';
import type { StreamPayload } from '@/services/perps/perpsRealtimeParsers';
import { requestQueue } from '@/services/queue/requestQueue';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

/**
 * Scalable, network-aware wallet realtime WebSocket client.
 *
 * - Proactively refreshes expiring/expired JWTs before opening (eliminates 401 on attempt 0).
 * - Pauses cleanly on background (`AppState`) and offline (`NetInfo`), resuming immediately online.
 * - Uses full-jitter exponential backoff (1s..30s) to prevent thundering-herd reconnect storms.
 * - Detects half-open cellular sockets with a heartbeat + pong watchdog.
 * - Persists `lastEventId` for lossless event replay across reconnects and app restarts.
 */
export type MarketStreamChannel =
  | 'l2Book'
  | 'fills'
  | 'candles'
  | 'allMids'
  | 'marketStatsV2'
  | 'traderState'
  | 'prediction';

export interface MarketStreamChannelRequest {
  readonly channel: MarketStreamChannel;
  readonly symbol?: string;
  readonly timeframe?: string;
  readonly marketId?: string;
}

export type MarketStreamUpdateListener = (
  payload: StreamPayload,
  topic: string,
) => void;

export type WalletRealtimeEvent = {
  id?: string;
  type?: string;
  eventType?: string;
  status?: string;
  signature?: string;
  address?: string;
  network?: string;
  topic?: string;
  channel?: string;
  data?: StreamPayload;
  timestamp?: number;
};

type WalletRealtimeListener = (event: WalletRealtimeEvent) => void;

type WalletRealtimeStatusListener = (connected: boolean) => void;

interface OutgoingChannelCommand {
  type: 'subscribe' | 'unsubscribe';
  channel: MarketStreamChannel;
  symbol?: string;
  timeframe?: string;
  marketId?: string;
}

interface ActiveChannelSubscription {
  readonly request: MarketStreamChannelRequest;
  readonly listeners: Set<MarketStreamUpdateListener>;
}

function normalizeChannelSymbol(raw: string): string {
  return raw.trim().toUpperCase().replace(/-USD$/u, '').replace(/-PERP$/u, '');
}

function resolveChannelTopicKey(request: MarketStreamChannelRequest): string {
  if (request.channel === 'prediction') {
    return `prediction:${request.marketId?.trim() ?? ''}`;
  }

  if (request.channel === 'allMids') {
    return 'phoenix:allMids';
  }

  if (request.channel === 'marketStatsV2') {
    return 'phoenix:marketStatsV2';
  }

  if (request.channel === 'traderState') {
    return 'phoenix:traderState';
  }

  const coin = normalizeChannelSymbol(request.symbol ?? '');

  if (request.channel === 'l2Book') {
    return `phoenix:l2Book:${coin}`;
  }

  if (request.channel === 'fills') {
    return `phoenix:fills:${coin}`;
  }

  return `phoenix:candles:${coin}:${request.timeframe?.trim() ?? '15m'}`;
}

function buildNormalizedChannelRequest(
  request: MarketStreamChannelRequest,
): MarketStreamChannelRequest {
  if (request.symbol !== undefined) {
    return {
      ...request,
      symbol: normalizeChannelSymbol(request.symbol),
    };
  }

  return request;
}

const RECONNECT_BASE_MS = 1_000;

const RECONNECT_MAX_MS = 30_000;

const HEARTBEAT_INTERVAL_MS = 25_000;

const PONG_TIMEOUT_MS = 10_000;

const JWT_EXPIRY_SAFETY_WINDOW_MS = 60_000;

const AUTH_PROTOCOL_PREFIX = 'otaku.';

function realtimeUrl(lastEventId: string | null): string {
  const base = Env.apiBaseUrl.replace(/^http/, 'ws');
  const url = `${base}/api/v1/realtime/wallet`;

  return lastEventId === null ? url : `${url}?lastEventId=${encodeURIComponent(lastEventId)}`;
}

function isJwtExpiringSoon(token: string, windowMs = JWT_EXPIRY_SAFETY_WINDOW_MS): boolean {
  const parts = token.split('.');

  if (parts.length !== 3) {
    return true;
  }

  try {
    const base64 = parts[1].replace(/-/gu, '+').replace(/_/gu, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const decoded = Buffer.from(padded, 'base64').toString('utf8');
    const payload = parseJsonBody<{ exp?: number }>(decoded);

    const exp = payload.exp;

    if (exp === undefined || !Number.isFinite(exp)) {
      return false;
    }

    return exp * 1_000 <= Date.now() + windowMs;
  } catch {
    return false;
  }
}

class WalletRealtimeClient {
  #socket: WebSocket | null = null;
  #token: string | null = null;
  #lastEventId: string | null = null;
  #listeners = new Set<WalletRealtimeListener>();
  #statusListeners = new Set<WalletRealtimeStatusListener>();
  #channelSubscriptions = new Map<string, ActiveChannelSubscription>();
  #reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  #heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  #pongWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
  #attempt = 0;
  #stopped = true;
  #paused = false;
  #isOnline = true;
  #opening = false;

  constructor() {
    AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'background') {
        this.#pause();
      } else if (state === 'active') {
        this.#resume();
      }
    });

    NetInfo.addEventListener((state: NetInfoState) => {
      const online = state.isConnected !== false;
      const wasOffline = !this.#isOnline;

      this.#isOnline = online;

      if (!online) {
        this.#clearTimers();
        this.#closeActiveSocket();
        this.#emitStatus(false);
      } else if (wasOffline && !this.#stopped && !this.#paused && this.#socket === null) {
        this.#attempt = 0;
        void this.#openWithFreshToken();
      }
    });
  }

  /** Connects (or reconnects) with a wallet access token. Idempotent when already connected. */
  connect(token: string): void {
    this.#token = token;
    this.#stopped = false;
    this.#paused = false;

    if (this.#lastEventId === null) {
      this.#lastEventId = nonSecretStorage.getString(StorageKeys.realtimeLastEventId) ?? null;
    }

    if (this.#socket !== null || this.#opening) {
      return;
    }

    void this.#openWithFreshToken();
  }

  disconnect(): void {
    this.#stopped = true;
    this.#opening = false;
    this.#token = null;
    this.#clearTimers();
    this.#closeActiveSocket();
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

  /**
   * Subscribes to a dynamic real-time market or account channel over the shared
   * authenticated WebSocket (`/api/v1/realtime/wallet`). Reference-counted and
   * automatically re-subscribed across reconnects and foreground resumes.
   */
  subscribeChannel(
    rawRequest: MarketStreamChannelRequest,
    listener: MarketStreamUpdateListener,
  ): () => void {
    const request = buildNormalizedChannelRequest(rawRequest);
    const key = resolveChannelTopicKey(request);
    const existing = this.#channelSubscriptions.get(key);

    if (existing !== undefined) {
      existing.listeners.add(listener);
    } else {
      const listeners = new Set<MarketStreamUpdateListener>([listener]);

      this.#channelSubscriptions.set(key, { request, listeners });
      this.#sendChannelCommand('subscribe', request);
    }

    return () => {
      const current = this.#channelSubscriptions.get(key);

      if (current === undefined) {
        return;
      }

      current.listeners.delete(listener);

      if (current.listeners.size === 0) {
        this.#channelSubscriptions.delete(key);
        this.#sendChannelCommand('unsubscribe', current.request);
      }
    };
  }

  #sendChannelCommand(
    type: 'subscribe' | 'unsubscribe',
    request: MarketStreamChannelRequest,
  ): void {
    if (this.#socket === null || this.#socket.readyState !== WebSocket.OPEN) {
      return;
    }

    try {
      const command: OutgoingChannelCommand = {
        type,
        channel: request.channel,
      };

      if (request.symbol !== undefined) {
        command.symbol = request.symbol;
      }

      if (request.timeframe !== undefined) {
        command.timeframe = request.timeframe;
      }

      if (request.marketId !== undefined) {
        command.marketId = request.marketId;
      }

      this.#socket.send(JSON.stringify(command));
    } catch (cause: unknown) {
      console.warn(`[WalletRealtime] Failed to send ${type} for ${request.channel}:`, cause);
    }
  }

  #resubscribeActiveChannels(): void {
    for (const entry of this.#channelSubscriptions.values()) {
      this.#sendChannelCommand('subscribe', entry.request);
    }
  }

  #emitStatus(connected: boolean): void {
    for (const listener of this.#statusListeners) {
      try {
        listener(connected);
      } catch (cause: unknown) {
        console.warn('[WalletRealtime] Status listener error:', cause);
      }
    }
  }

  #closeActiveSocket(): void {
    if (this.#socket === null) {
      return;
    }

    const socket = this.#socket;
    this.#socket = null;
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;

    try {
      socket.close();
    } catch (cause: unknown) {
      console.warn('[WalletRealtime] Failed to close socket:', cause);
    }
  }

  async #openWithFreshToken(forceRefresh = false): Promise<void> {
    if (this.#stopped || this.#paused || !this.#isOnline || this.#opening || this.#socket !== null) {
      return;
    }

    this.#opening = true;

    try {
      let token = sessionStore.getAccessToken() ?? this.#token;

      if (token === null) {
        return;
      }

      if ((forceRefresh || isJwtExpiringSoon(token)) && sessionStore.getRefreshToken() !== null) {
        try {
          token = await refreshSessionWithQueue();
          this.#token = token;
        } catch (cause: unknown) {
          console.warn('[WalletRealtime] Token refresh failed:', cause);

          if (sessionStore.getAccessToken() === null) {
            this.disconnect();

            return;
          }
        }
      }

      if (this.#stopped || this.#paused || !this.#isOnline) {
        return;
      }

      this.#openSocket(token);
    } finally {
      this.#opening = false;
    }
  }

  #openSocket(token: string): void {
    try {
      const socket = new WebSocket(realtimeUrl(this.#lastEventId), [
        `${AUTH_PROTOCOL_PREFIX}${token}`,
      ]);

      this.#socket = socket;

      socket.onopen = () => {
        if (this.#socket !== socket) {
          return;
        }

        this.#attempt = 0;
        this.#startHeartbeat();
        this.#resubscribeActiveChannels();
        this.#emitStatus(true);

        void requestQueue.processPendingRequests().catch((cause: unknown) => {
          console.warn('[WalletRealtime] Offline queue flush failed:', cause);
        });
      };

      socket.onmessage = (event) => {
        this.#handleMessage(String(event.data));
      };

      socket.onerror = (event) => {
        if (this.#socket !== socket) {
          return;
        }

        if (this.#attempt >= 3) {
          console.error('[WalletRealtime] Socket error after retries:', event.type, 'attempt', this.#attempt);
        } else {
          console.warn('[WalletRealtime] Transient socket error (retrying):', event.type, 'attempt', this.#attempt);
        }

        this.#emitStatus(false);
      };

      socket.onclose = () => {
        if (this.#socket !== socket) {
          return;
        }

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
    if (raw === 'pong') {
      this.#clearPongWatchdog();

      return;
    }

    let message: WalletRealtimeEvent;

    try {
      message = parseJsonBody<WalletRealtimeEvent>(raw);
    } catch (cause: unknown) {
      console.warn('[WalletRealtime] Dropped non-JSON frame:', cause);

      return;
    }

    // Avoid hammering MMKV on high-frequency market stream ticks; only persist wallet events.
    if (message.type === 'market.stream.update' && message.topic !== undefined) {
      const payload = message.data;

      if (payload !== undefined) {
        const key = message.topic.startsWith('phoenix:traderState:')
          ? 'phoenix:traderState'
          : message.topic;

        const subscription = this.#channelSubscriptions.get(key);

        if (subscription !== undefined) {
          for (const listener of subscription.listeners) {
            try {
              listener(payload, message.topic);
            } catch (cause: unknown) {
              console.warn('[WalletRealtime] Channel listener error:', cause);
            }
          }
        }
      }

      return;
    }

    if (message.id !== undefined && message.type === 'wallet.portfolio.invalidate') {
      this.#lastEventId = message.id;
      nonSecretStorage.setString(StorageKeys.realtimeLastEventId, message.id);
    }

    for (const listener of this.#listeners) {
      try {
        listener(message);
      } catch (cause: unknown) {
        console.warn('[WalletRealtime] Listener error:', cause);
      }
    }
  }

  #scheduleReconnect(): void {
    if (this.#stopped || this.#paused || !this.#isOnline || this.#reconnectTimer !== null) {
      return;
    }

    // Full jitter exponential backoff (prevents thundering-herd reconnect storms at scale).
    const ceiling = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** Math.min(this.#attempt, 6));
    const delay = Math.max(500, Math.round(Math.random() * ceiling));
    const shouldForceRefresh = this.#attempt >= 1;

    this.#attempt += 1;

    this.#reconnectTimer = setTimeout(() => {
      this.#reconnectTimer = null;
      void this.#openWithFreshToken(shouldForceRefresh);
    }, delay);
  }

  #pause(): void {
    if (this.#stopped || this.#paused) {
      return;
    }

    this.#paused = true;
    this.#clearTimers();
    this.#closeActiveSocket();
    this.#emitStatus(false);
  }

  #resume(): void {
    if (this.#stopped || !this.#paused) {
      return;
    }

    this.#paused = false;
    this.#attempt = 0;

    if (this.#isOnline) {
      void this.#openWithFreshToken();
    }
  }

  #startHeartbeat(): void {
    this.#clearHeartbeat();
    this.#heartbeatTimer = setInterval(() => {
      if (this.#socket !== null && this.#socket.readyState === WebSocket.OPEN) {
        this.#socket.send('ping');
        this.#armPongWatchdog();
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  #armPongWatchdog(): void {
    this.#clearPongWatchdog();
    this.#pongWatchdogTimer = setTimeout(() => {
      console.warn('[WalletRealtime] Heartbeat pong timeout; recycling half-open socket.');
      this.#closeActiveSocket();
      this.#emitStatus(false);
      this.#scheduleReconnect();
    }, PONG_TIMEOUT_MS);
  }

  #clearPongWatchdog(): void {
    if (this.#pongWatchdogTimer !== null) {
      clearTimeout(this.#pongWatchdogTimer);
      this.#pongWatchdogTimer = null;
    }
  }

  #clearHeartbeat(): void {
    this.#clearPongWatchdog();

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
