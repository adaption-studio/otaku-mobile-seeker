import { fetch as expoFetch } from 'expo/fetch';

import { Env } from '@/config/environment';
import { sessionStore } from '@/services/auth/sessionStore';
import { Endpoints } from '@/services/api/endpoints';

export type ChatStreamPart =
  | { type: 'text'; text: string }
  | { type: 'file'; mediaType: string; url: string; filename?: string };

export type ChatStreamMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  parts: ChatStreamPart[];
};

export type StreamChatCallbacks = {
  onTextDelta: (delta: string) => void;
  onToolCall?: (toolName: string, status: 'calling' | 'success') => void;
};

type StreamChunk = {
  type?: string;
  delta?: string;
  textDelta?: string;
  toolName?: string;
  errorText?: string;
};

/**
 * Streams a multi-turn chat completion from the backend.
 *
 * The backend returns an AI SDK UI-message stream (SSE `data:` frames); this
 * parses `text-delta` parts (and tool-call parts) into typed callbacks.
 */
export async function streamChat(input: {
  messages: ChatStreamMessage[];
  signal?: AbortSignal;
  callbacks: StreamChatCallbacks;
}): Promise<string> {
  const token = sessionStore.getAccessToken();
  const baseHeaders = { 'Content-Type': 'application/json' };
  const headers = token === null ? baseHeaders : { ...baseHeaders, Authorization: `Bearer ${token}` };

  const response = await expoFetch(`${Env.apiBaseUrl}${Endpoints.ai.chat}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ messages: input.messages, trigger: 'submit-message' }),
    signal: input.signal,
  });

  if (!response.ok || response.body === null) {
    throw new Error(`Chat request failed (HTTP ${response.status}).`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  const handleChunk = (chunk: StreamChunk): boolean => {
    if (chunk.type === 'text-delta') {
      const delta = chunk.delta ?? chunk.textDelta ?? '';
      accumulated += delta;
      input.callbacks.onTextDelta(delta);
    } else if (chunk.type === 'tool-input-start') {
      input.callbacks.onToolCall?.(chunk.toolName ?? 'tool', 'calling');
    } else if (chunk.type === 'tool-output-available') {
      input.callbacks.onToolCall?.(chunk.toolName ?? 'tool', 'success');
    } else if (chunk.type === 'error') {
      throw new Error(chunk.errorText ?? 'The assistant stream failed.');
    }

    return true;
  };

  const drain = (): void => {
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();

      if (!line.startsWith('data:')) {
        continue;
      }

      const payload = line.slice(5).trim();

      if (payload === '[DONE]' || payload.length === 0) {
        continue;
      }

      try {
        // SAFETY: the backend emits UI-message-stream frames whose shape matches StreamChunk.
        handleChunk(JSON.parse(payload) as StreamChunk);
      } catch (cause: unknown) {
        if (cause instanceof Error && cause.message.startsWith('The assistant')) {
          throw cause;
        }

        console.warn('[chatStream] Dropped unparseable frame:', cause);
      }
    }
  };

  for (;;) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    drain();
  }

  buffer += decoder.decode();
  drain();

  return accumulated;
}
