import { z } from 'zod';

import { otakuCardSchema } from '@/features/chat/domain/structuredOutputSchema';
import { Endpoints } from '@/services/api/endpoints';
import { assistantTxProposalSchema } from '@/services/tx-firewall/txFirewallTypes';

const voiceTokenSummarySchema = z.object({
  name: z.string(),
  symbol: z.string(),
  address: z.string(),
  iconUrl: z.string().optional(),
  price: z.number().nullable().optional(),
  priceChange: z.number().nullable().optional(),
  marketCap: z.number().nullable().optional(),
  volume: z.number().nullable().optional(),
});

const voiceTokenDetailSchema = z.object({
  name: z.string(),
  symbol: z.string(),
  address: z.string(),
  iconUrl: z.string().optional(),
  price: z.number().nullable().optional(),
  priceChange: z.number().nullable().optional(),
  marketCap: z.number().nullable().optional(),
  liquidity: z.number().nullable().optional(),
  volume: z.number().nullable().optional(),
  description: z.string().nullable().optional(),
  dexPaid: z.string().nullable().optional(),
  alert: z.string().nullable().optional(),
  devHoldings: z.string().nullable().optional(),
  topHolders: z.string().nullable().optional(),
  holderCount: z.string().nullable().optional(),
  audit: z.enum(['pass', 'warn', 'fail']).nullable().optional(),
  insiders: z.string().nullable().optional(),
  websiteUrl: z.string().nullable().optional(),
  twitterUrl: z.string().nullable().optional(),
  telegramUrl: z.string().nullable().optional(),
  chartData: z.array(z.object({ value: z.number(), time: z.number() })).nullable().optional(),
});

const voiceWalletHoldingSchema = z.object({
  symbol: z.string(),
  mint: z.string(),
  icon: z.string().optional(),
  amount: z.union([z.number(), z.string()]),
  value: z.number().optional(),
  valueUsd: z.number().optional(),
});

const voiceQuoteSwapSchema = z.object({
  inputMint: z.string(),
  outputMint: z.string(),
  inAmount: z.union([z.number(), z.string()]),
  outAmount: z.union([z.number(), z.string()]),
  priceImpactPct: z.string().optional(),
  slippageBps: z.number().optional(),
});

export const voiceToolStructuredSchema = z.union([
  z.object({
    ok: z.literal(true),
    card: otakuCardSchema,
  }),
  z.object({
    ok: z.literal(true),
    category: z.string().optional(),
    tokens: z.array(voiceTokenSummarySchema),
  }),
  z.object({
    ok: z.literal(true),
    token: voiceTokenDetailSchema,
  }),
  z.object({
    ok: z.literal(true),
    wallet: z.string(),
    totalBalance: z.number(),
    totalChange24h: z.number().optional(),
    tokenCount: z.number().optional(),
    collectibleCount: z.number().optional(),
    topHoldings: z.array(voiceWalletHoldingSchema),
  }),
  z.object({
    ok: z.literal(true),
    quote: voiceQuoteSwapSchema,
  }),
]);

export type VoiceToolStructured = z.infer<typeof voiceToolStructuredSchema>;

const voiceServerEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('session.ready'), chatId: z.string(), voice: z.string() }),
  z.object({ type: z.literal('session.reconnecting'), attempt: z.number(), maxAttempts: z.number() }),
  z.object({ type: z.literal('pong'), ts: z.number().optional() }),
  z.object({ type: z.literal('speech.started') }),
  z.object({ type: z.literal('speech.stopped') }),
  z.object({ type: z.literal('transcript.user'), text: z.string() }),
  z.object({ type: z.literal('transcript.user.delta'), text: z.string() }),
  z.object({ type: z.literal('response.started'), responseId: z.string() }),
  z.object({ type: z.literal('audio.delta'), itemId: z.string(), deltaBase64: z.string() }),
  z.object({ type: z.literal('audio.done'), itemId: z.string() }),
  z.object({ type: z.literal('transcript.agent.delta'), delta: z.string() }),
  z.object({ type: z.literal('tool.start'), name: z.string() }),
  z.object({
    type: z.literal('card.loading'),
    toolName: z.string(),
    status: z.enum(['loading', 'ready', 'error']),
  }),
  z.object({
    type: z.literal('tool.result'),
    name: z.string(),
    ok: z.boolean(),
    structured: voiceToolStructuredSchema.optional().catch(undefined),
  }),
  z.object({ type: z.literal('tx.proposal'), proposal: assistantTxProposalSchema }),
  z.object({ type: z.literal('response.done'), status: z.string(), transcript: z.string() }),
  z.object({ type: z.literal('session.closed'), code: z.number(), reason: z.string() }),
  z.object({ type: z.literal('error'), message: z.string(), fatal: z.boolean() }),
]);

export type VoiceServerEvent = z.infer<typeof voiceServerEventSchema>;

type VoiceClientCommand =
  | { readonly type: 'audio.append'; readonly audioBase64: string }
  | { readonly type: 'text.send'; readonly text: string }
  | {
      readonly type: 'attachment.add';
      readonly name?: string;
      readonly mediaType: string;
      readonly dataUrl?: string;
      readonly textContent?: string;
    }
  | { readonly type: 'interrupt'; readonly audioEndMs: number }
  | { readonly type: 'vad.speech_start' }
  | { readonly type: 'vad.speech_end' }
  | { readonly type: 'ping' };

export type VoiceEventListener = (event: VoiceServerEvent) => void;

export interface VoiceTransportSocket {
  readonly readyState: number;
  onopen: (() => void) | null;
  onmessage: ((event: { readonly data?: string | ArrayBuffer | Blob | null }) => void) | null;
  onerror: ((event: { readonly type?: string }) => void) | null;
  onclose: ((event: { readonly code: number; readonly reason: string }) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export type VoiceSocketFactory = (url: string, protocols: string[]) => VoiceTransportSocket;

export type VoiceConnectionOptions = {
  readonly chatId?: string;
  readonly onEvent: VoiceEventListener;
  readonly onClose?: () => void;
  readonly createSocket?: VoiceSocketFactory;
  readonly resolveAccessToken?: () => Promise<string | null>;
  readonly resolveWsUrl?: (chatId?: string) => string;
  readonly reconnectBaseDelayMs?: number;
  readonly maxReconnectAttempts?: number;
};

const CONNECT_TIMEOUT_MS = 10_000;

const HEARTBEAT_INTERVAL_MS = 20_000;

const LIVENESS_TIMEOUT_MS = 45_000;

const DEFAULT_MAX_RECONNECT_ATTEMPTS = 5;

const DEFAULT_RECONNECT_BASE_DELAY_MS = 500;

const RECONNECT_MAX_DELAY_MS = 8_000;

// Holds ~3 seconds of 32 ms Silero pre-roll + opening speech frames while the cascade WS opens.
const MAX_BUFFERED_COMMANDS = 96;

const SOCKET_OPEN_READY_STATE = 1;

const NON_RETRYABLE_CLOSE_CODES = new Set([1000, 1005, 4001, 4401, 4403]);

const rawTextSchema = z.string();

function defaultCreateSocket(url: string, protocols: string[]): VoiceTransportSocket {
  const ws = new WebSocket(url, protocols);

  const adapter: VoiceTransportSocket = {
    get readyState(): number {
      return ws.readyState;
    },
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send(data: string): void {
      ws.send(data);
    },
    close(code?: number, reason?: string): void {
      ws.close(code, reason);
    },
  };

  ws.onopen = () => {
    adapter.onopen?.();
  };

  ws.onmessage = (event) => {
    const parsedData = rawTextSchema.safeParse(event.data);
    adapter.onmessage?.({ data: parsedData.success ? parsedData.data : null });
  };

  ws.onerror = (event) => {
    adapter.onerror?.({ type: event.type });
  };

  ws.onclose = (event) => {
    adapter.onclose?.({ code: event.code, reason: event.reason });
  };

  return adapter;
}

async function defaultResolveAccessToken(onEvent: VoiceEventListener): Promise<string | null> {
  const [{ sessionStore }, { refreshSessionWithQueue }] = await Promise.all([
    import('@/services/auth/sessionStore'),
    import('@/services/auth/sessionRefresh'),
  ]);

  await sessionStore.ensureLoaded();

  if (sessionStore.getAccessToken() !== null && sessionStore.isAccessTokenExpired()) {
    try {
      await refreshSessionWithQueue();
    } catch (cause) {
      console.error('[VoiceAgentClient] Failed to refresh expired access token:', cause);
      onEvent({
        type: 'error',
        message: 'Your wallet session expired. Please unlock or sign in again.',
        fatal: true,
      });

      return null;
    }
  }

  const token = sessionStore.getAccessToken();

  if (token === null) {
    onEvent({
      type: 'error',
      message: 'Sign in with your wallet to start live voice.',
      fatal: true,
    });

    return null;
  }

  return token;
}

async function defaultResolveVoiceWsUrl(chatId?: string): Promise<string> {
  const { Env } = await import('@/config/environment');
  const base = Env.apiBaseUrl.replace(/\/+$/u, '');

  const wsBase = base.startsWith('https://')
    ? `wss://${base.slice('https://'.length)}`
    : base.startsWith('http://')
      ? `ws://${base.slice('http://'.length)}`
      : base;

  const query = chatId ? `?chatId=${encodeURIComponent(chatId)}` : '';

  return `${wsBase}${Endpoints.ai.voice}${query}`;
}

export class VoiceAgentClient {
  #socket: VoiceTransportSocket | null = null;
  #connectingPromise: Promise<boolean> | null = null;
  #options: VoiceConnectionOptions | null = null;
  #activeChatId: string | undefined;
  #pendingQueue: VoiceClientCommand[] = [];
  #heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  #connectTimeout: ReturnType<typeof setTimeout> | null = null;
  #reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  #reconnectAttempts = 0;
  #connectionGen = 0;
  #lastServerActivityMs = 0;
  #onEvent: VoiceEventListener | null = null;
  #isClosed = false;

  /**
   * Configures the cascaded Silero VAD + STT/DeepSeek/TTS session without opening
   * an upfront WebSocket connection while the user is silent.
   */
  configure(options: VoiceConnectionOptions): void {
    this.disconnect();
    this.#isClosed = false;
    this.#options = options;
    this.#activeChatId = options.chatId;
    this.#reconnectAttempts = 0;
    this.#onEvent = options.onEvent;
  }

  async ensureConnected(): Promise<boolean> {
    if (this.#isClosed || this.#options === null) {
      return false;
    }

    if (this.#socket !== null && this.#socket.readyState === SOCKET_OPEN_READY_STATE) {
      return true;
    }

    if (this.#connectingPromise !== null) {
      return await this.#connectingPromise;
    }

    this.#clearReconnectTimer();
    const activeOptions = this.#options;

    const promise = this.#openSocket(activeOptions).finally(() => {
      if (this.#connectingPromise === promise) {
        this.#connectingPromise = null;
      }
    });

    this.#connectingPromise = promise;

    return await promise;
  }

  async #openSocket(options: VoiceConnectionOptions): Promise<boolean> {
    const gen = ++this.#connectionGen;

    const token = options.resolveAccessToken
      ? await options.resolveAccessToken()
      : await defaultResolveAccessToken(options.onEvent);

    if (token === null || this.#isClosed || gen !== this.#connectionGen) {
      this.#pendingQueue = [];

      return false;
    }

    const effectiveChatId = this.#activeChatId ?? options.chatId;

    const url = options.resolveWsUrl
      ? options.resolveWsUrl(effectiveChatId)
      : await defaultResolveVoiceWsUrl(effectiveChatId);

    const factory = options.createSocket ?? defaultCreateSocket;
    const socket = factory(url, [`otaku.${token}`]);
    this.#socket = socket;

    return await new Promise<boolean>((resolve) => {
      let settled = false;

      const finish = (ok: boolean) => {
        this.#clearConnectTimeout();

        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };

      this.#connectTimeout = setTimeout(() => {
        if (!settled && gen === this.#connectionGen) {
          console.warn('[VoiceAgentClient] Connection timed out after', CONNECT_TIMEOUT_MS, 'ms');

          try {
            socket.close(1001, 'Connect timeout');
          } catch {
            // Ignore close errors on stalled sockets.
          }

          this.#socket = null;
          finish(false);
          this.#scheduleReconnect(options, 'Connection to Otaku voice timed out.');
        }
      }, CONNECT_TIMEOUT_MS);

      socket.onopen = () => {
        if (this.#isClosed || gen !== this.#connectionGen) {
          socket.close(1000, 'Aborted');
          finish(false);

          return;
        }

        this.#reconnectAttempts = 0;
        this.#lastServerActivityMs = Date.now();
        this.#flushPendingQueue();

        this.#clearHeartbeat();
        this.#heartbeatTimer = setInterval(() => {
          if (gen !== this.#connectionGen || this.#isClosed) {
            return;
          }

          const silentMs = Date.now() - this.#lastServerActivityMs;

          if (this.#lastServerActivityMs > 0 && silentMs > LIVENESS_TIMEOUT_MS) {
            console.warn('[VoiceAgentClient] Voice socket silent for', silentMs, 'ms; reconnecting.');
            this.#clearHeartbeat();
            this.#socket = null;

            try {
              socket.close(1001, 'Heartbeat timeout');
            } catch {
              // Ignore close errors.
            }

            this.#scheduleReconnect(options, 'Voice connection stalled.');

            return;
          }

          this.#sendImmediate({ type: 'ping' });
        }, HEARTBEAT_INTERVAL_MS);

        finish(true);
      };

      socket.onmessage = (event) => {
        if (gen !== this.#connectionGen || this.#isClosed) {
          return;
        }

        this.#lastServerActivityMs = Date.now();
        const rawText = rawTextSchema.safeParse(event.data);

        if (!rawText.success) {
          console.warn('[VoiceAgentClient] Received unexpected non-text WebSocket frame.');

          return;
        }

        try {
          const parsed = voiceServerEventSchema.safeParse(JSON.parse(rawText.data));

          if (parsed.success) {
            if (parsed.data.type === 'pong') {
              return;
            }

            if (parsed.data.type === 'session.ready' && parsed.data.chatId.length > 0) {
              this.#activeChatId = parsed.data.chatId;
            }

            options.onEvent(parsed.data);
          } else {
            console.warn(
              '[VoiceAgentClient] Unrecognized server voice event:',
              parsed.error.issues,
            );
          }
        } catch (cause) {
          console.error('[VoiceAgentClient] Failed to parse server JSON frame:', cause);
          options.onEvent({
            type: 'error',
            message: 'Received malformed voice frame from server.',
            fatal: false,
          });
        }
      };

      socket.onerror = (event) => {
        if (gen !== this.#connectionGen || this.#isClosed) {
          finish(false);

          return;
        }

        console.warn('[VoiceAgentClient] WebSocket transport error:', event.type);
        finish(false);
      };

      socket.onclose = (event) => {
        if (gen !== this.#connectionGen) {
          finish(false);

          return;
        }

        this.#clearHeartbeat();
        this.#clearConnectTimeout();
        this.#socket = null;
        finish(false);

        if (this.#isClosed) {
          return;
        }

        if (NON_RETRYABLE_CLOSE_CODES.has(event.code)) {
          if (event.code !== 1000 && event.code !== 1005) {
            options.onEvent({
              type: 'error',
              message: event.reason || 'Your voice session expired. Please reconnect.',
              fatal: true,
            });
          }

          options.onClose?.();

          return;
        }

        console.warn(
          '[VoiceAgentClient] Voice socket dropped abnormally; scheduling auto-reconnect:',
          event.code,
          event.reason,
        );
        this.#scheduleReconnect(
          options,
          event.reason || `Voice session disconnected (code ${event.code}).`,
        );
      };
    });
  }

  #scheduleReconnect(options: VoiceConnectionOptions, reason: string): void {
    if (this.#isClosed || this.#options !== options) {
      return;
    }

    const maxAttempts = options.maxReconnectAttempts ?? DEFAULT_MAX_RECONNECT_ATTEMPTS;

    if (this.#reconnectAttempts >= maxAttempts) {
      options.onEvent({
        type: 'error',
        message: reason,
        fatal: true,
      });
      options.onClose?.();

      return;
    }

    const baseDelay = options.reconnectBaseDelayMs ?? DEFAULT_RECONNECT_BASE_DELAY_MS;
    const expDelay = Math.min(RECONNECT_MAX_DELAY_MS, baseDelay * 2 ** this.#reconnectAttempts);
    const jitter = baseDelay > 0 ? Math.floor(Math.random() * Math.min(200, baseDelay)) : 0;

    this.#reconnectAttempts += 1;

    options.onEvent({
      type: 'session.reconnecting',
      attempt: this.#reconnectAttempts,
      maxAttempts,
    });

    this.#clearReconnectTimer();
    this.#reconnectTimer = setTimeout(() => {
      this.#reconnectTimer = null;

      if (!this.#isClosed && this.#options === options) {
        void this.ensureConnected();
      }
    }, expDelay + jitter);
  }

  appendAudio(audioBase64: string): void {
    this.#enqueueOrSend({ type: 'audio.append', audioBase64 });
  }

  sendTextTurn(text: string): void {
    const trimmed = text.trim();

    if (trimmed.length > 0) {
      this.#enqueueOrSend({ type: 'text.send', text: trimmed });
    }
  }

  sendAttachment(input: {
    readonly name?: string;
    readonly mediaType: string;
    readonly dataUrl?: string;
    readonly textContent?: string;
  }): void {
    this.#enqueueOrSend({
      type: 'attachment.add',
      name: input.name,
      mediaType: input.mediaType,
      dataUrl: input.dataUrl,
      textContent: input.textContent,
    });
  }

  interrupt(audioEndMs: number): void {
    if (this.#socket !== null && this.#socket.readyState === SOCKET_OPEN_READY_STATE) {
      this.#sendImmediate({ type: 'interrupt', audioEndMs: Math.max(0, Math.round(audioEndMs)) });
    }
  }

  sendVadSpeechStart(): void {
    this.#enqueueOrSend({ type: 'vad.speech_start' });
  }

  sendVadSpeechEnd(): void {
    this.#enqueueOrSend({ type: 'vad.speech_end' });
  }

  disconnect(): void {
    this.#connectionGen += 1;
    this.#isClosed = true;
    this.#connectingPromise = null;
    this.#options = null;
    this.#pendingQueue = [];
    this.#reconnectAttempts = 0;
    this.#clearHeartbeat();
    this.#clearConnectTimeout();
    this.#clearReconnectTimer();

    if (this.#socket !== null) {
      try {
        this.#socket.close(1000, 'Client ended voice session');
      } catch (cause) {
        console.warn('[VoiceAgentClient] Error closing voice WebSocket:', cause);
      }

      this.#socket = null;
    }

    this.#onEvent = null;
  }

  #enqueueOrSend(payload: VoiceClientCommand): void {
    if (this.#isClosed || this.#options === null) {
      return;
    }

    if (this.#socket !== null && this.#socket.readyState === SOCKET_OPEN_READY_STATE) {
      this.#sendImmediate(payload);

      return;
    }

    if (this.#pendingQueue.length >= MAX_BUFFERED_COMMANDS) {
      this.#pendingQueue.shift();
    }

    this.#pendingQueue.push(payload);
    void this.ensureConnected();
  }

  #flushPendingQueue(): void {
    if (this.#socket === null || this.#socket.readyState !== SOCKET_OPEN_READY_STATE) {
      return;
    }

    const snapshot = this.#pendingQueue;
    this.#pendingQueue = [];

    for (const command of snapshot) {
      this.#sendImmediate(command);
    }
  }

  #sendImmediate(payload: VoiceClientCommand): void {
    if (this.#socket === null || this.#socket.readyState !== SOCKET_OPEN_READY_STATE) {
      return;
    }

    try {
      this.#socket.send(JSON.stringify(payload));
    } catch (cause) {
      console.error('[VoiceAgentClient] Failed to transmit WS command:', payload.type, cause);
      this.#onEvent?.({
        type: 'error',
        message: 'Failed to transmit voice data to server.',
        fatal: false,
      });
    }
  }

  #clearHeartbeat(): void {
    if (this.#heartbeatTimer !== null) {
      clearInterval(this.#heartbeatTimer);
      this.#heartbeatTimer = null;
    }
  }

  #clearConnectTimeout(): void {
    if (this.#connectTimeout !== null) {
      clearTimeout(this.#connectTimeout);
      this.#connectTimeout = null;
    }
  }

  #clearReconnectTimer(): void {
    if (this.#reconnectTimer !== null) {
      clearTimeout(this.#reconnectTimer);
      this.#reconnectTimer = null;
    }
  }
}
