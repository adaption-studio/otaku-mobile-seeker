import type { UIMessage } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';

import { Env } from '@/config/environment';
import type { CardLoadingState, OtakuCard } from '@/features/chat/domain/structuredOutputSchema';
import type { ChatUIMessage } from '@/features/chat/domain/chatTypes';
import { Endpoints } from '@/services/api/endpoints';
import { refreshSessionWithQueue } from '@/services/auth/sessionRefresh';
import { sessionStore } from '@/services/auth/sessionStore';
import {
  consumeAssistantUIMessageStream,
  type ConsumeAssistantUIMessageStreamInput,
} from '@/services/assistant/consumeAssistantUIMessageStream';
import type { AssistantAttachment } from '@/services/assistant/voiceAssistant';
import { createChat, syncChatMessages } from '@/services/chat/chatApi';
import type { AssistantTxProposal } from '@/services/tx-firewall/txFirewallTypes';

export { consumeAssistantUIMessageStream, type ConsumeAssistantUIMessageStreamInput };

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

  const bodyStream = response.body;

  const byteStream: ReadableStream<Uint8Array> =
    bodyStream !== null && 'getReader' in bodyStream
      ? bodyStream
      : await response.text().then(
          (fullText) =>
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new TextEncoder().encode(fullText));
                controller.close();
              },
            }),
        );

  const consumed = await consumeAssistantUIMessageStream({
    stream: byteStream,
    onCardLoading: input.onCardLoading,
    onTxProposal: input.onTxProposal,
    onUpdate: input.onUpdate,
  });

  const resolvedChatId = await chatIdPromise;

  if (resolvedChatId !== null && (consumed.finalText.length > 0 || consumed.finalCard !== undefined)) {
    const fallbackParts: ChatUIMessage['parts'] = [
      {
        type: 'text',
        text: consumed.rawText.trim().startsWith('{') ? consumed.rawText : consumed.finalText,
      },
    ];

    if (consumed.finalCard !== undefined) {
      fallbackParts.push({
        type: 'data-otaku-card',
        id: 'otaku-card',
        data: consumed.finalCard,
      });
    }

    const assistantMessage: ChatUIMessage =
      consumed.lastMessage !== undefined && consumed.lastMessage.parts.length > 0
        ? {
            ...consumed.lastMessage,
            id: consumed.lastMessage.id || makeMessageId('assistant'),
          }
        : {
            id: makeMessageId('assistant'),
            role: 'assistant',
            parts: fallbackParts,
          };

    void syncChatMessages(resolvedChatId, [assistantMessage]).catch((cause) => {
      console.error('[assistantChatStream] Failed to persist assistant reply to history:', cause);
    });
  }

  return { chatId: resolvedChatId, text: consumed.finalText };
}
