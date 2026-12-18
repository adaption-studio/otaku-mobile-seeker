import { z } from 'zod';

import { Env } from '@/config/environment';
import { otakuCardSchema } from '@/features/chat/domain/structuredOutputSchema';
import { Endpoints } from '@/services/api/endpoints';
import { refreshSessionWithQueue } from '@/services/auth/sessionRefresh';
import { sessionStore } from '@/services/auth/sessionStore';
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

type VoiceEventListener = (event: VoiceServerEvent) => void;

type VoiceConnectionOptions = {
  readonly chatId?: string;
  readonly onEvent: VoiceEventListener;
  readonly onClose?: () => void;
};

const CONNECT_TIMEOUT_MS = 10_000;

const HEARTBEAT_INTERVAL_MS = 25_000;

const rawTextSchema = z.string();

function buildVoiceWsUrl(chatId?: string): string {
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
  #socket: WebSocket | null = null;
  #heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  #connectTimeout: ReturnType<typeof setTimeout> | null = null;
  #onEvent: VoiceEventListener | null = null;
  #isClosed = false;

  async connect(options: VoiceConnectionOptions): Promise<boolean> {
    this.disconnect();
    this.#isClosed = false;
    this.#onEvent = options.onEvent;

    await sessionStore.ensureLoaded();

    if (sessionStore.getAccessToken() !== null && sessionStore.isAccessTokenExpired()) {
      try {
        await refreshSessionWithQueue();
      } catch (cause) {
        console.error('[VoiceAgentClient] Failed to refresh expired access token:', cause);
        options.onEvent({
          type: 'error',
          message: 'Your wallet session expired. Please unlock or sign in again.',
          fatal: true,
        });

        return false;
      }
    }

    const token = sessionStore.getAccessToken();

    if (token === null) {
      options.onEvent({
        type: 'error',
        message: 'Sign in with your wallet to start live voice.',
        fatal: true,
      });

      return false;
    }

    const url = buildVoiceWsUrl(options.chatId);
    const socket = new WebSocket(url, [`otaku.${token}`]);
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
        if (!settled) {
          console.error('[VoiceAgentClient] Connection timed out after', CONNECT_TIMEOUT_MS, 'ms');
          options.onEvent({
            type: 'error',
            message: 'Connection to Otaku live voice timed out. Please try again.',
            fatal: true,
          });
          this.disconnect();
          finish(false);
        }
      }, CONNECT_TIMEOUT_MS);

      socket.onopen = () => {
        if (this.#isClosed) {
          socket.close(1000, 'Aborted');
          finish(false);

          return;
        }

        this.#heartbeatTimer = setInterval(() => {
          this.#sendJson({ type: 'ping' });
        }, HEARTBEAT_INTERVAL_MS);

        finish(true);
      };

      socket.onmessage = (event) => {
        const rawText = rawTextSchema.safeParse(event.data);

        if (!rawText.success) {
          console.warn('[VoiceAgentClient] Received unexpected non-text WebSocket frame.');

          return;
        }

        try {
          const parsed = voiceServerEventSchema.safeParse(JSON.parse(rawText.data));

          if (parsed.success) {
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
            message: 'Received malformed live voice frame from server.',
            fatal: false,
          });
        }
      };

      socket.onerror = (event) => {
        console.error('[VoiceAgentClient] WebSocket transport error:', event.type);
        options.onEvent({
          type: 'error',
          message: 'Could not connect to Otaku live voice server.',
          fatal: !settled,
        });
        finish(false);
      };

      socket.onclose = (event) => {
        this.#clearHeartbeat();
        this.#clearConnectTimeout();
        this.#socket = null;

        if (!this.#isClosed && event.code !== 1000 && event.code !== 1005) {
          console.warn(
            '[VoiceAgentClient] Voice socket closed abnormally:',
            event.code,
            event.reason,
          );
          options.onEvent({
            type: 'error',
            message: event.reason || `Live voice disconnected (code ${event.code}).`,
            fatal: true,
          });
        }

        options.onClose?.();
        finish(false);
      };
    });
  }

  appendAudio(audioBase64: string): void {
    this.#sendJson({ type: 'audio.append', audioBase64 });
  }

  sendTextTurn(text: string): void {
    const trimmed = text.trim();

    if (trimmed.length > 0) {
      this.#sendJson({ type: 'text.send', text: trimmed });
    }
  }

  sendAttachment(input: {
    readonly name?: string;
    readonly mediaType: string;
    readonly dataUrl?: string;
    readonly textContent?: string;
  }): void {
    this.#sendJson({
      type: 'attachment.add',
      name: input.name,
      mediaType: input.mediaType,
      dataUrl: input.dataUrl,
      textContent: input.textContent,
    });
  }

  interrupt(audioEndMs: number): void {
    this.#sendJson({ type: 'interrupt', audioEndMs: Math.max(0, Math.round(audioEndMs)) });
  }

  sendVadSpeechStart(): void {
    this.#sendJson({ type: 'vad.speech_start' });
  }

  sendVadSpeechEnd(): void {
    this.#sendJson({ type: 'vad.speech_end' });
  }

  disconnect(): void {
    this.#isClosed = true;
    this.#clearHeartbeat();
    this.#clearConnectTimeout();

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

  #sendJson(payload: VoiceClientCommand): void {
    if (this.#socket === null || this.#socket.readyState !== WebSocket.OPEN) {
      if (
        payload.type !== 'audio.append' &&
        payload.type !== 'ping' &&
        payload.type !== 'vad.speech_start' &&
        payload.type !== 'vad.speech_end'
      ) {
        console.warn(
          '[VoiceAgentClient] Cannot send command while socket is not open:',
          payload.type,
        );
        this.#onEvent?.({
          type: 'error',
          message: 'Live voice connection is not ready. Please try again.',
          fatal: false,
        });
      }

      return;
    }

    try {
      this.#socket.send(JSON.stringify(payload));
    } catch (cause) {
      console.error('[VoiceAgentClient] Failed to transmit WS command:', payload.type, cause);
      this.#onEvent?.({
        type: 'error',
        message: 'Failed to transmit live voice data to server.',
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
}
