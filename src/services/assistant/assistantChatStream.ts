import type { UIMessage } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';
import { z } from 'zod';

import { Env } from '@/config/environment';
import {
  cardLoadingSchema,
  otakuCardSchema,
  parseOtakuStructuredMessage,
  type CardLoadingState,
  type OtakuCard,
} from '@/features/chat/domain/structuredOutputSchema';
import type { ChatUIMessage } from '@/features/chat/domain/chatTypes';
import { Endpoints } from '@/services/api/endpoints';
import { refreshSessionWithQueue } from '@/services/auth/sessionRefresh';
import { sessionStore } from '@/services/auth/sessionStore';
import type { AssistantAttachment } from '@/services/assistant/voiceAssistant';
import { createChat, syncChatMessages } from '@/services/chat/chatApi';
import {
  type AssistantTxProposal,
  assistantTxProposalSchema,
} from '@/services/tx-firewall/txFirewallTypes';

export type StreamAssistantChatInput = {
  readonly prompt: string;
  readonly attachments: readonly AssistantAttachment[];
  readonly existingChatId: string | null;
  readonly signal: AbortSignal;
  readonly onChatId?: (chatId: string) => void;
  readonly onCardLoading?: (loading: CardLoadingState) => void;
  readonly onTxProposal?: (proposal: AssistantTxProposal) => void;
  readonly onUpdate: (text: string, isFinal: boolean, card?: OtakuCard) => void;
};

const sseTextDeltaSchema = z.object({
  type: z.literal('text-delta'),
  delta: z.string(),
});

const sseTxProposalSchema = z.union([
  z.object({
    type: z.literal('data-tx-proposal'),
    data: assistantTxProposalSchema,
  }),
  z.object({
    type: z.literal('tx-proposal'),
    proposal: assistantTxProposalSchema,
  }),
]);

const sseCardLoadingSchema = z.object({
  type: z.literal('data-card-loading'),
  data: cardLoadingSchema,
});

const sseOtakuCardSchema = z.object({
  type: z.literal('data-otaku-card'),
  data: otakuCardSchema,
});

function makeMessageId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function resolveValidAccessToken(): Promise<string | null> {
  await sessionStore.ensureLoaded();

  if (sessionStore.getAccessToken() === null) {
    return null;
  }

  if (sessionStore.isAccessTokenExpired()) {
    try {
      await refreshSessionWithQueue();
    } catch (cause) {
      console.error('[assistantChatStream] Failed to refresh expired access token:', cause);

      return null;
    }
  }

  return sessionStore.getAccessToken();
}

/**
 * Streams a real AI response from POST /api/v1/chat (with shared tools & image attachments)
 * and persists both the user turn and assistant reply to PostgreSQL chat history.
 */
export async function streamAssistantChatReply(
  input: StreamAssistantChatInput,
): Promise<{ readonly chatId: string | null; readonly text: string }> {
  let token = await resolveValidAccessToken();

  if (token === null) {
    const message = 'Please unlock or sign in to your wallet to chat with Otaku.';

    input.onUpdate(message, true);

    return { chatId: input.existingChatId, text: message };
  }

  const userParts: UIMessage['parts'] = [{ type: 'text', text: input.prompt }];

  for (const att of input.attachments) {
    if (att.dataUrl && att.mediaType) {
      userParts.push({
        type: 'file',
        mediaType: att.mediaType,
        url: att.dataUrl,
        filename: att.name,
      });
    }
  }

  const userMessage: UIMessage = {
    id: makeMessageId('user'),
    role: 'user',
    parts: userParts,
  };

  let chatId = input.existingChatId;

  // Create chat session & persist user turn concurrently so POST /api/v1/chat fires at t=0ms.
  const chatIdPromise: Promise<string | null> =
    chatId !== null
      ? Promise.resolve(chatId)
      : createChat('Untitled Chat')
          .then((created) => {
            chatId = created.id;
            input.onChatId?.(created.id);

            return created.id;
          })
          .catch((cause) => {
            console.error('[assistantChatStream] Failed to create chat session for history:', cause);

            return null;
          });

  void chatIdPromise.then((resolvedId) => {
    if (resolvedId !== null) {
      void syncChatMessages(resolvedId, [userMessage]).catch((cause) => {
        console.error('[assistantChatStream] Failed to persist user message to history:', cause);
      });
    }
  });

  const chatUrl = `${Env.apiBaseUrl.replace(/\/+$/u, '')}${Endpoints.ai.chat}`;

  const requestBody = JSON.stringify({
    messages: [
      {
        id: userMessage.id,
        role: 'user',
        content: input.prompt,
        parts: userParts,
      },
    ],
  });

  const executeFetch = (bearer: string) =>
    expoFetch(chatUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${bearer}`,
      },
      body: requestBody,
      signal: input.signal,
    });

  let response = await executeFetch(token);

  if (response.status === 401) {
    await response.body?.cancel();

    try {
      await refreshSessionWithQueue();
      token = sessionStore.getAccessToken();

      if (token !== null) {
        response = await executeFetch(token);
      }
    } catch (cause) {
      console.error('[assistantChatStream] Re-authentication after 401 failed:', cause);
    }
  }

  if (!response.ok) {
    console.error('[assistantChatStream] Chat endpoint returned HTTP', response.status);

    const fallback =
      response.status === 401
        ? 'Your session expired. Please unlock your wallet and try again.'
        : `Otaku AI returned an error (${response.status}). Please try again.`;

    input.onUpdate(fallback, true);

    return { chatId, text: fallback };
  }

  let rawAccumulated = '';
  let latestVisible = '';
  let streamedCard: OtakuCard | undefined;
  let lastEmitMs = 0;
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;
  const STREAM_FLUSH_MS = 20;

  const flushVisibleText = () => {
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }

    lastEmitMs = Date.now();
    input.onUpdate(latestVisible, false);
  };

  const scheduleTextFlush = () => {
    const elapsed = Date.now() - lastEmitMs;

    if (elapsed >= STREAM_FLUSH_MS) {
      flushVisibleText();

      return;
    }

    if (pendingTimer === null) {
      pendingTimer = setTimeout(() => {
        flushVisibleText();
      }, STREAM_FLUSH_MS - elapsed);
    }
  };

  const processLine = (line: string) => {
    const trimmed = line.trim();

    if (!trimmed.startsWith('data:')) {
      return;
    }

    const data = trimmed.slice(5).trim();

    if (data === '' || data === '[DONE]') {
      return;
    }

    try {
      const json: unknown = JSON.parse(data);
      const parsedProposal = sseTxProposalSchema.safeParse(json);

      if (parsedProposal.success) {
        const proposal =
          'data' in parsedProposal.data ? parsedProposal.data.data : parsedProposal.data.proposal;

        input.onTxProposal?.(proposal);

        return;
      }

      const parsedLoading = sseCardLoadingSchema.safeParse(json);

      if (parsedLoading.success) {
        input.onCardLoading?.(parsedLoading.data.data);

        return;
      }

      const parsedCard = sseOtakuCardSchema.safeParse(json);

      if (parsedCard.success) {
        streamedCard = parsedCard.data.data;

        if (pendingTimer !== null) {
          clearTimeout(pendingTimer);
          pendingTimer = null;
        }

        lastEmitMs = Date.now();
        input.onUpdate(latestVisible, false, streamedCard);

        return;
      }

      const parsed = sseTextDeltaSchema.safeParse(json);

      if (parsed.success) {
        rawAccumulated += parsed.data.delta;
        const partial = parseOtakuStructuredMessage(rawAccumulated, true);

        if (partial.content.length > 0 && partial.content !== latestVisible) {
          latestVisible = partial.content;
          scheduleTextFlush();
        }
      }
    } catch (cause) {
      console.warn('[assistantChatStream] Ignored non-JSON SSE frame:', cause);
    }
  };

  const bodyStream = response.body;

  if (bodyStream !== null && 'getReader' in bodyStream) {
    const reader = bodyStream.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const chunk = await reader.read();

        if (chunk.done) {
          break;
        }

        buffer += decoder.decode(chunk.value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          processLine(line);
        }
      }

      if (buffer.length > 0) {
        processLine(buffer);
      }
    } finally {
      reader.releaseLock();
    }
  } else {
    const fullText = await response.text();

    for (const line of fullText.split('\n')) {
      processLine(line);
    }
  }

  if (pendingTimer !== null) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }

  const completed = parseOtakuStructuredMessage(rawAccumulated, false);
  const finalText = completed.content || latestVisible;
  const finalCard = streamedCard ?? completed.card;

  input.onUpdate(finalText, true, finalCard);

  const resolvedChatId = await chatIdPromise;

  if (resolvedChatId !== null && finalText.length > 0) {
    const assistantParts: ChatUIMessage['parts'] = [
      { type: 'text', text: rawAccumulated.trim().startsWith('{') ? rawAccumulated : finalText },
    ];

    if (finalCard !== undefined) {
      assistantParts.push({
        type: 'data-otaku-card',
        id: 'otaku-card',
        data: finalCard,
      });
    }

    const assistantMessage: ChatUIMessage = {
      id: makeMessageId('assistant'),
      role: 'assistant',
      parts: assistantParts,
    };

    void syncChatMessages(resolvedChatId, [assistantMessage]).catch((cause) => {
      console.error('[assistantChatStream] Failed to persist assistant reply to history:', cause);
    });
  }

  return { chatId: resolvedChatId, text: finalText };
}
