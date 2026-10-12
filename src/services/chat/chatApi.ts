import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

/** Chat session + history contracts (mirror `chatHistoryController.ts`). */
export interface ChatSessionSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatHistoryMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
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
  created_at: string;
  updated_at: string;
}

interface SessionsEnvelope {
  success?: boolean;
  chats?: SessionDto[];
  next_cursor?: string | null;
  has_more?: boolean;
}

interface ChatEnvelope {
  success?: boolean;
  chat_id?: string;
  title?: string;
  created_at?: string;
  updated_at?: string;
  messages?: Array<{ id?: string; role?: string; content?: string; created_at?: string }>;
  next_cursor?: string | null;
  has_more?: boolean;
}

interface CreateChatEnvelope {
  success?: boolean;
  chat?: SessionDto;
}

function mapSession(dto: SessionDto): ChatSessionSummary {
  return { id: dto.id, title: dto.title, createdAt: dto.created_at, updatedAt: dto.updated_at };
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

  const envelope = await apiClient.request<ChatEnvelope, undefined>({
    method: 'GET',
    path: `${Endpoints.ai.chats}/${encodeURIComponent(chatId)}`,
    query,
    auth: true,
    parse: parseJsonBody<ChatEnvelope>,
  });

  const messages = (envelope.messages ?? []).map((message, index): ChatHistoryMessage => ({
    id: message.id ?? `${chatId}-${index}`,
    role: message.role === 'assistant' ? 'assistant' : message.role === 'system' ? 'system' : 'user',
    content: message.content ?? '',
    createdAt: message.created_at ?? new Date().toISOString(),
  }));

  return {
    chat: {
      id: envelope.chat_id ?? chatId,
      title: envelope.title ?? '',
      createdAt: envelope.created_at ?? new Date().toISOString(),
      updatedAt: envelope.updated_at ?? new Date().toISOString(),
    },
    messages,
    nextCursor: envelope.next_cursor ?? null,
    hasMore: envelope.has_more ?? false,
  };
}

export async function syncChatMessages(
  chatId: string,
  messages: Array<{ id: string; role: 'user' | 'assistant'; content: string }>,
): Promise<number> {
  const body = {
    messages: messages.map((message) => ({
      id: message.id,
      role: message.role,
      parts: [{ type: 'text', text: message.content }],
    })),
  };

  const envelope = await apiClient.request<{ success?: boolean; synced_messages?: number }, typeof body>({
    method: 'POST',
    path: `${Endpoints.ai.chats}/${encodeURIComponent(chatId)}/sync`,
    body,
    auth: true,
    retry: false,
    parse: parseJsonBody<{ success?: boolean; synced_messages?: number }>,
  });

  return envelope.synced_messages ?? 0;
}
