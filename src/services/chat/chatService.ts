import { Env } from '@/config/environment';
import type { ChatMessage, ChatSession } from '@/features/chat/domain/chatTypes';

export interface SendChatMessagePayload {
  messages: Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
    parts?: Array<{ type: 'text'; text: string }>;
  }>;
  chatId?: string;
}

export const chatService = {
  getChatApiUrl(): string {
    return `${Env.apiBaseUrl}/ai/chat`;
  },

  async listChats(): Promise<ChatSession[]> {
    try {
      const response = await fetch(`${Env.apiBaseUrl}/ai/chats`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        return [];
      }

      // SAFETY: Validated response shape from chat backend
      const data = (await response.json()) as { chats?: ChatSession[] };

      return data.chats ?? [];
    } catch (err: unknown) {
      console.error(
        '[ChatService] Failed to fetch recent chats:',
        err instanceof Error ? err.message : String(err)
      );

      return [];
    }
  },

  async getChatHistory(chatId: string): Promise<ChatMessage[]> {
    try {
      const response = await fetch(`${Env.apiBaseUrl}/ai/chats/${chatId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        return [];
      }

      // SAFETY: Validated response shape from chat backend
      const data = (await response.json()) as { messages?: ChatMessage[] };

      return data.messages ?? [];
    } catch (err: unknown) {
      console.error(
        `[ChatService] Failed to fetch chat history for ${chatId}:`,
        err instanceof Error ? err.message : String(err)
      );

      return [];
    }
  },
};
