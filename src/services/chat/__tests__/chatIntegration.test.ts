import { describe, expect, it, mock } from 'bun:test';
import { Chat } from '@ai-sdk/react';
import type { UIMessage, UIMessageChunk } from 'ai';

import { chatDisplayText, prepareChatMessages, serializeChatMessage } from '../chatProtocol';
import { chatHistorySchema } from '../chatHistorySchema';
import { ChatHistorySync } from '../chatHistorySync';
import { createChatTransport } from '../chatTransport';

const reply = '{"type":"chat","content":"Hello from Otaku.","token":null,"tokens":null}';

const user: UIMessage = { id: 'user-1', role: 'user', parts: [{ type: 'text', text: 'Hello' }] };

const assistant: UIMessage = { id: 'assistant-1', role: 'assistant', parts: [{ type: 'text', text: reply }] };

function sseResponse(chunks: UIMessageChunk[]) {
  const bytes = new TextEncoder().encode(chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\r\n\r\n`).join('') + 'data: [DONE]\r\n\r\n');
  let offset = 0;

  return new Response(new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close();

        return;
      }

      controller.enqueue(bytes.slice(offset, offset + 7));
      offset += 7;
    },
  }), { headers: { 'Content-Type': 'text/event-stream', 'x-vercel-ai-ui-message-stream': 'v1' } });
}

function completeResponse() {
  return sseResponse([
    { type: 'start', messageId: assistant.id },
    { type: 'start-step' },
    { type: 'text-start', id: 'text-1' },
    { type: 'text-delta', id: 'text-1', delta: reply.slice(0, 25) },
    { type: 'text-delta', id: 'text-1', delta: reply.slice(25) },
    { type: 'text-end', id: 'text-1' },
    { type: 'finish-step' },
    { type: 'finish', finishReason: 'stop' },
  ]);
}

describe('mobile chat integration', () => {
  it('keeps a successful SDK reply ready when the separate history save fails', async () => {
    const sync = mock(async () => { throw new Error('History unavailable'); });
    const writer = new ChatHistorySync({ createChat: async () => ({ id: 'chat-1' }), syncChatMessages: sync });
    let saveError: Error | undefined;
    let saveTask: Promise<void> | undefined;
    let requestBody = '';

    const fetch = Object.assign(async (_input: RequestInfo | URL, init?: RequestInit) => {
      requestBody = String(init?.body);

      return completeResponse();
    }, { preconnect: () => undefined });

    const chat = new Chat<UIMessage>({
      id: 'stable-sdk-id',
      transport: createChatTransport({ api: 'https://example.test/api/v1/chat', fetch }),
      onFinish: ({ messages, isError, isAbort }) => {
        if (isError || isAbort) return;

        saveTask = writer.save(messages).catch((cause: Error) => { saveError = cause; });
      },
    });

    await chat.sendMessage({ text: 'Hello' });
    await saveTask;

    expect(chat.status).toBe('ready');
    expect(chat.error).toBeUndefined();
    expect(chatDisplayText(chat.messages[1].parts.flatMap((part) => part.type === 'text' ? [part.text] : []).join(''))).toBe('Hello from Otaku.');
    expect(saveError?.message).toBe('History unavailable');
    expect(JSON.parse(requestBody)).toMatchObject({ id: 'stable-sdk-id', trigger: 'submit-message' });
    expect(writer.chatId).toBe('chat-1');
  });

  it('reports an arbitrary SSE error without swallowing it or replacing partial output', async () => {
    const fetch = Object.assign(async () => sseResponse([
      { type: 'start', messageId: 'partial' },
      { type: 'text-start', id: 'text' },
      { type: 'text-delta', id: 'text', delta: 'Partial response' },
      { type: 'error', errorText: 'Provider temporarily unavailable' },
    ]), { preconnect: () => undefined });

    const chat = new Chat<UIMessage>({ transport: createChatTransport({ fetch }) });

    await chat.sendMessage({ text: 'Hello' });

    expect(chat.status).toBe('error');
    expect(chat.error?.message).toBe('Provider temporarily unavailable');
    expect(chat.messages[1].parts).toContainEqual({ type: 'text', text: 'Partial response', state: 'streaming' });
  });

  it('retries generation with the submit-message trigger accepted by the mobile backend', async () => {
    const bodies: string[] = [];

    const fetch = Object.assign(async (_input: RequestInfo | URL, init?: RequestInit) => {
      bodies.push(String(init?.body));

      return completeResponse();
    }, { preconnect: () => undefined });

    const chat = new Chat<UIMessage>({ transport: createChatTransport({ fetch }) });

    await chat.sendMessage({ text: 'Hello' });
    await chat.regenerate();

    expect(bodies).toHaveLength(2);
    expect(JSON.parse(bodies[1])).toMatchObject({ trigger: 'submit-message' });
    expect(chat.messages).toHaveLength(2);
  });

  it('stops an in-flight request without turning cancellation into an error or saving an incomplete reply', async () => {
    const started = Promise.withResolvers<void>();
    let saved = false;
    let aborted = false;

    const fetch = Object.assign(async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise((resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          aborted = true;
          const cause = new Error('Stopped');
          cause.name = 'AbortError';
          reject(cause);
        }, { once: true });
        started.resolve();
      });
    }, { preconnect: () => undefined });

    const chat = new Chat<UIMessage>({
      transport: createChatTransport({ fetch }),
      onFinish: ({ isAbort, isError }) => { saved = !isAbort && !isError; },
    });

    const request = chat.sendMessage({ text: 'Hello' });
    await started.promise;
    await chat.stop();
    await request;

    expect(aborted).toBe(true);
    expect(saved).toBe(false);
    expect(chat.error).toBeUndefined();
    expect(chat.status).toBe('ready');
  });

  it('retries unsaved turns with stable local IDs and does not create a duplicate session', async () => {
    let attempts = 0;
    const createChat = mock(async () => ({ id: 'chat-1' }));
    const batches: UIMessage[][] = [];

    const writer = new ChatHistorySync({
      createChat,
      syncChatMessages: async (_chatId, messages) => {
        batches.push(messages);

        if (++attempts === 1) throw new Error('Save failed');

        return messages.length;
      },
    });

    await expect(writer.save([user, assistant])).rejects.toThrow('Save failed');
    await writer.save([]);

    expect(createChat).toHaveBeenCalledTimes(1);
    expect(batches[1].map((message) => serializeChatMessage(message).local_id)).toEqual(['user-1', 'assistant-1']);
  });

  it('keeps new conversations separate and serializes concurrent history saves', async () => {
    let creates = 0;

    const api = {
      createChat: async () => ({ id: `chat-${++creates}` }),
      syncChatMessages: async (_chatId: string, messages: UIMessage[]) => messages.length,
    };

    const first = new ChatHistorySync(api);
    const second = new ChatHistorySync(api);

    await Promise.all([first.save([user]), first.save([assistant])]);
    await second.save([user]);

    expect(creates).toBe(2);
    expect(first.chatId).not.toBe(second.chatId);
  });

  it('only syncs new messages after a successful save', async () => {
    const batches: string[][] = [];

    const writer = new ChatHistorySync({
      createChat: async () => ({ id: 'chat' }),
      syncChatMessages: async (_id, messages) => {
        batches.push(messages.map((message) => message.id));

        return messages.length;
      },
    });

    await writer.save([user, assistant]);
    await writer.save([user, assistant, { ...user, id: 'next-user' }]);

    expect(batches).toEqual([['user-1', 'assistant-1'], ['next-user']]);
  });

  it('serializes the backend history contract without storing image data or metadata', () => {
    const serialized = serializeChatMessage({
      ...user,
      metadata: { localPreviewUri: 'file:///private/preview.jpg' },
      parts: [...user.parts, { type: 'file', mediaType: 'image/jpeg', filename: 'picture.jpg', url: 'data:image/jpeg;base64,large-payload' }],
    });

    expect(Object.keys(serialized)).toEqual(['local_id', 'role', 'content', 'tool_calls']);
    expect(serialized.local_id).toBe(user.id);
    expect(serialized.content.text).toBe('Hello');
    expect(JSON.stringify(serialized)).not.toContain('large-payload');
    expect(JSON.stringify(serialized)).not.toContain('file:///');
  });

  it('loads both legacy object content and plain string history', () => {
    const history = chatHistorySchema.parse({ messages: [
      { id: 'a', role: 'user', content: 'Hello' },
      { id: 'b', role: 'assistant', content: { text: reply, parts: assistant.parts } },
    ] });

    expect(history.messages[0].content.text).toBe('Hello');
    expect(history.messages[1].content.parts).toEqual(assistant.parts);
  });

  it('decodes partial structured content, JSON escapes and Unicode as text streams in', () => {
    expect(chatDisplayText('{"type":"chat","con')).toBe('');
    expect(chatDisplayText('{"type":"chat","content":"Hello')).toBe('Hello');
    expect(chatDisplayText('{"type":"chat","content":"Line 1\\nLine 2 \\"yes\\"')).toBe('Line 1\nLine 2 "yes"');
    expect(chatDisplayText('{"type":"chat","content":"Hello \\u26')).toBe('Hello ');
    expect(chatDisplayText('{"type":"chat","content":"Hello \\u263a"}')).toBe('Hello ☺');
    expect(chatDisplayText(reply)).toBe('Hello from Otaku.');
    expect(chatDisplayText('Plain markdown **reply**')).toBe('Plain markdown **reply**');
  });

  it('only sends current image bytes and removes blank assistant/tool history', () => {
    const image: UIMessage = {
      ...user,
      parts: [{ type: 'file', mediaType: 'image/jpeg', filename: 'image.jpg', url: 'data:image/jpeg;base64,bytes' }],
    };

    expect(prepareChatMessages([image])[0].parts).toEqual(image.parts);
    const prepared = prepareChatMessages([image, { id: 'blank', role: 'assistant', parts: [] }, user]);
    expect(prepared).toHaveLength(2);
    expect(prepared[0].parts).toEqual([{ type: 'text', text: '[Image: image.jpg]' }]);
    expect(prepareChatMessages([{ ...image, parts: [{ type: 'file', mediaType: 'image/jpeg', url: 'file:///image.jpg' }] }])[0].parts[0].type).toBe('text');
  });
});
