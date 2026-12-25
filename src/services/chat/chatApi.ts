import { safeValidateUIMessages, type UIMessage } from 'ai';

import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';
import { serializeChatMessage, chatMessageText } from './chatProtocol';
import { chatHistorySchema } from './chatHistorySchema';

/** Chat session + history contracts (mirror `chatHistoryController.ts`). */
export interface ChatSessionSummary {
  id: string;
  title: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatHistoryMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  parts: UIMessage['parts'];
  createdAt: string;
}

export interface ChatHistory {
  chat: ChatSessionSummary;
  messages: ChatHistoryMessage[];
  nextCursor: string | null;
  hasMore: boolean;
}

interface SessionDto {
  id: string;
  title: string;
  is_pinned?: boolean;
  created_at: string;
  updated_at: string;
}

interface SessionsEnvelope {
  success?: boolean;
  chats?: SessionDto[];
  next_cursor?: string | null;
  has_more?: boolean;
}

interface CreateChatEnvelope {
  success?: boolean;
  chat?: SessionDto;
}

function mapSession(dto: SessionDto): ChatSessionSummary {
  return {
    id: dto.id,
    title: dto.title,
    isPinned: dto.is_pinned === true,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
  };
}

export async function listChats(limit = 20, cursor?: string): Promise<{ chats: ChatSessionSummary[]; nextCursor: string | null }> {
  const query: Record<string, string | number | boolean> = cursor === undefined ? { limit } : { limit, cursor };

  const envelope = await apiClient.request<SessionsEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.ai.chats,
    query,
    auth: true,
    parse: parseJsonBody<SessionsEnvelope>,
  });

  return {
    chats: (envelope.chats ?? []).map(mapSession),
    nextCursor: envelope.next_cursor ?? null,
  };
}

export async function createChat(title?: string): Promise<ChatSessionSummary> {
  const envelope = await apiClient.request<CreateChatEnvelope, { title?: string }>({
    method: 'POST',
    path: Endpoints.ai.chats,
    body: title === undefined ? {} : { title },
    auth: true,
    retry: false,
    parse: parseJsonBody<CreateChatEnvelope>,
  });

  if (envelope.chat === undefined) {
    throw new Error('The chat service did not return a session.');
  }

  return mapSession(envelope.chat);
}

export async function getChatHistory(chatId: string, limit = 50, cursor?: string): Promise<ChatHistory> {
  const query: Record<string, string | number | boolean> = cursor === undefined ? { limit } : { limit, cursor };

  const envelope = await apiClient.request({
    method: 'GET',
    path: `${Endpoints.ai.chats}/${encodeURIComponent(chatId)}`,
    query,
    auth: true,
    parse: (body) => chatHistorySchema.parse(JSON.parse(body)),
  });

  const messages = await Promise.all(envelope.messages.map(async (message): Promise<ChatHistoryMessage> => {
    const { id, role } = message;
    let content = message.content.text ?? '';
    let parts: UIMessage['parts'] = [{ type: 'text', text: content }];

    if (message.content.parts?.length) {
      const validated = await safeValidateUIMessages({ messages: [{ id, role, parts: message.content.parts }] });

      if (validated.success) {
        parts = validated.data[0].parts;
        content = content || chatMessageText(validated.data[0]);
      }
    }

    return { id, role, content, parts, createdAt: message.created_at ?? new Date().toISOString() };
  }));

  return {
    chat: {
      id: envelope.chat_id ?? chatId,
      title: envelope.title ?? '',
      isPinned: envelope.is_pinned === true,
      createdAt: envelope.created_at ?? new Date().toISOString(),
      updatedAt: envelope.updated_at ?? new Date().toISOString(),
    },
    messages,
    nextCursor: envelope.next_cursor ?? null,
    hasMore: envelope.has_more ?? false,
  };
}

export interface SyncChatMessagesResult {
  syncedCount: number;
  title?: string;
}

export async function syncChatMessages(
  chatId: string,
  messages: UIMessage[],
): Promise<SyncChatMessagesResult> {
  const body = {
    messages: messages.map(serializeChatMessage),
  };

  type SyncEnvelope = {
    success?: boolean;
    title?: string;
    synced_messages?: Array<{ local_id: string; server_id: string; created_at: string }>;
  };

  const envelope = await apiClient.request<SyncEnvelope, typeof body>({
    method: 'POST',
    path: `${Endpoints.ai.chats}/${encodeURIComponent(chatId)}/sync`,
    body,
    auth: true,
    retry: false,
    parse: parseJsonBody<SyncEnvelope>,
  });

  const cleanTitle = envelope.title?.trim();

  return {
    syncedCount: envelope.synced_messages?.length ?? 0,
    title: cleanTitle && cleanTitle.length > 0 ? cleanTitle : undefined,
  };
}

export async function updateChatPin(
  chatId: string,
  isPinned: boolean,
): Promise<ChatSessionSummary> {
  const envelope = await apiClient.request<CreateChatEnvelope, { is_pinned: boolean }>({
    method: 'PATCH',
    path: `${Endpoints.ai.chats}/${encodeURIComponent(chatId)}`,
    body: { is_pinned: isPinned },
    auth: true,
    retry: false,
    parse: parseJsonBody<CreateChatEnvelope>,
  });

  if (envelope.chat === undefined) {
    throw new Error('The chat service did not return an updated session.');
  }

  return mapSession(envelope.chat);
}

export async function deleteChatSession(chatId: string): Promise<void> {
  await apiClient.request<{ success?: boolean }, undefined>({
    method: 'DELETE',
    path: `${Endpoints.ai.chats}/${encodeURIComponent(chatId)}`,
    auth: true,
    retry: false,
    parse: parseJsonBody<{ success?: boolean }>,
  });
}
