import { useCallback, useEffect, useRef, useState } from 'react';

import { createChat, getChatHistory, syncChatMessages } from '@/services/chat/chatApi';
import { streamChat, type ChatStreamMessage, type ChatStreamPart } from '@/services/chat/chatStream';
import { formatDuration } from '../domain/chatHelpers';
import type { AttachedMedia, AttachedToken, ChatMessage } from '../domain/chatTypes';

function toStreamPart(message: ChatMessage): ChatStreamPart[] {
  const parts: ChatStreamPart[] = [{ type: 'text', text: message.content }];

  if (message.attachedMedia !== undefined && message.attachedMedia.type?.startsWith('image/') === true) {
    parts.push({
      type: 'file',
      mediaType: message.attachedMedia.type,
      url: message.attachedMedia.uri,
      filename: message.attachedMedia.name,
    });
  }

  return parts;
}

function toStreamMessage(message: ChatMessage): ChatStreamMessage {
  return { id: message.id, role: message.role, parts: toStreamPart(message) };
}

export function useChatSession(initialToken?: AttachedToken, chatId?: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(chatId !== undefined);
  const [attachedToken, setAttachedToken] = useState<AttachedToken | undefined>(initialToken);
  const [attachedMedia, setAttachedMedia] = useState<AttachedMedia | undefined>(undefined);
  const [activeChatId, setActiveChatId] = useState<string | undefined>(chatId);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setActiveChatId(chatId);

    if (chatId === undefined) {
      setMessages([]);
      setIsLoadingHistory(false);

      return;
    }

    let isMounted = true;
    setIsLoadingHistory(true);

    getChatHistory(chatId)
      .then((history) => {
        if (!isMounted) return;

        setMessages(
          history.messages.map((message) => ({
            id: message.id,
            role: message.role,
            content: message.content,
            createdAt: Date.parse(message.createdAt) || Date.now(),
          })),
        );
      })
      .catch((cause: unknown) => {
        console.error('[useChatSession] Failed to load history:', cause);
      })
      .finally(() => {
        if (isMounted) setIsLoadingHistory(false);
      });

    return () => {
      isMounted = false;
    };
  }, [chatId]);

  const removeAttachedToken = useCallback(() => setAttachedToken(undefined), []);
  const removeAttachedMedia = useCallback(() => setAttachedMedia(undefined), []);

  const resetChat = useCallback(() => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setAttachedToken(undefined);
    setAttachedMedia(undefined);
    setIsGenerating(false);
  }, []);

  const sendMessage = useCallback(
    async (text: string, media?: AttachedMedia, token?: AttachedToken) => {
      if (!text && !media && !token) return;

      const userMsgId = `user-${Date.now()}`;
      const assistantMsgId = `assistant-${Date.now()}`;
      const startTime = Date.now();

      const userMessage: ChatMessage = {
        id: userMsgId,
        role: 'user',
        content: text,
        createdAt: startTime,
        attachedMedia: media,
        attachedToken: token,
      };

      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        isStreaming: true,
      };

      const context = [...messages, userMessage];

      setMessages([...context, assistantPlaceholder]);
      setAttachedToken(undefined);
      setAttachedMedia(undefined);
      setIsGenerating(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const accumulated = await streamChat({
          messages: context.map(toStreamMessage),
          signal: controller.signal,
          callbacks: {
            onTextDelta: (delta) => {
              setMessages((prev) =>
                prev.map((msg) => (msg.id === assistantMsgId ? { ...msg, content: msg.content + delta } : msg)),
              );
            },
          },
        });

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  content: msg.content || accumulated,
                  isStreaming: false,
                  duration: formatDuration((Date.now() - startTime) / 1000),
                }
              : msg,
          ),
        );

        let sessionId = activeChatId;

        if (sessionId === undefined) {
          const chat = await createChat(userMessage.content.slice(0, 60));

          sessionId = chat.id;
          setActiveChatId(sessionId);
        }

        await syncChatMessages(sessionId, [
          { id: userMsgId, role: 'user', content: userMessage.content },
          { id: assistantMsgId, role: 'assistant', content: accumulated },
        ]);
      } catch (cause: unknown) {
        const message = cause instanceof Error ? cause.message : 'The assistant is unavailable.';

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId ? { ...msg, content: `⚠️ ${message}`, isStreaming: false } : msg,
          ),
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [messages, activeChatId],
  );

  return {
    messages,
    isGenerating,
    isLoadingHistory,
    chatId: activeChatId,
    sendMessage,
    resetChat,
    attachedToken,
    setAttachedToken,
    removeAttachedToken,
    attachedMedia,
    setAttachedMedia,
    removeAttachedMedia,
  };
}
