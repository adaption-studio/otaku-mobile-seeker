import type { UIMessage } from 'ai';

import { Env } from '@/config/environment';
import { Endpoints } from '@/services/api/endpoints';
import { authenticatedChatFetch } from './authenticatedChatFetch';
import { createChatTransport } from './chatTransport';

export type ChatStreamPart = Extract<UIMessage['parts'][number], { type: 'text' | 'file' }>;

export type ChatStreamMessage = { id: string; role: UIMessage['role']; parts: ChatStreamPart[] };

export type StreamChatCallbacks = {
  onTextDelta: (delta: string) => void;
  onToolCall?: (toolName: string, status: 'calling' | 'success') => void;
};

/** The voice overlay consumes the same SDK-validated SSE transport as chat. */
export async function streamChat(input: {
  messages: ChatStreamMessage[];
  signal?: AbortSignal;
  callbacks: StreamChatCallbacks;
}): Promise<string> {
  const transport = createChatTransport({
    api: `${Env.apiBaseUrl}${Endpoints.ai.chat}`,
    fetch: authenticatedChatFetch,
  });

  const stream = await transport.sendMessages({
    chatId: input.messages[0]?.id ?? 'assistant',
    messages: input.messages,
    trigger: 'submit-message',
    messageId: undefined,
    abortSignal: input.signal,
  });

  const reader = stream.getReader();
  const toolNames = new Map<string, string>();
  let accumulated = '';

  try {
    for (;;) {
      if (input.signal?.aborted) {
        const cause = new Error('The response was stopped.');
        cause.name = 'AbortError';
        throw cause;
      }

      const { done, value: chunk } = await reader.read();

      if (done) break;

      if (chunk.type === 'text-delta') {
        accumulated += chunk.delta;
        input.callbacks.onTextDelta(chunk.delta);
      } else if (chunk.type === 'tool-input-start') {
        toolNames.set(chunk.toolCallId, chunk.toolName);
        input.callbacks.onToolCall?.(chunk.toolName, 'calling');
      } else if (chunk.type === 'tool-output-available') {
        input.callbacks.onToolCall?.(toolNames.get(chunk.toolCallId) ?? 'tool', 'success');
      } else if (chunk.type === 'error') {
        throw new Error(chunk.errorText);
      } else if (chunk.type === 'abort') {
        const cause = new Error('The response was stopped.');
        cause.name = 'AbortError';
        throw cause;
      }
    }

    return accumulated;
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}
