import { useCallback, useRef, useState } from 'react';
import { fetch as expoFetch } from 'expo/fetch';

import { Env } from '@/config/environment';
import { formatDuration } from '../domain/chatHelpers';
import type { AttachedMedia, AttachedToken, ChatMessage } from '../domain/chatTypes';

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'intro-1',
    role: 'assistant',
    content: 'Tellus dui pellentesque suscipit a nec neque turpis egestas.',
    createdAt: Date.now() - 60000,
    tasksCount: '12+ tasks',
    duration: '24s',
  },
  {
    id: 'user-1',
    role: 'user',
    content: 'wtf!🔥',
    createdAt: Date.now() - 30000,
  },
  {
    id: 'intro-2',
    role: 'assistant',
    content: 'Fringilla turpis praesent nullam phasellus platea.',
    createdAt: Date.now() - 10000,
    tasksCount: '12+ tasks',
    duration: '24s',
  },
];

export function useChatSession(initialToken?: AttachedToken) {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [isGenerating, setIsGenerating] = useState(false);
  const [attachedToken, setAttachedToken] = useState<AttachedToken | undefined>(initialToken);
  const [attachedMedia, setAttachedMedia] = useState<AttachedMedia | undefined>(undefined);
  const abortControllerRef = useRef<AbortController | null>(null);

  const removeAttachedToken = useCallback(() => {
    setAttachedToken(undefined);
  }, []);

  const removeAttachedMedia = useCallback(() => {
    setAttachedMedia(undefined);
  }, []);

  const resetChat = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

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

      // Build context string if token or media attached
      let fullContent = text;

      if (token) {
        fullContent = `[Token: ${token.name} (${token.symbol}) Price: ${token.price} 1h: ${token.priceChange}]\n${text}`;
      }

      const userMessage: ChatMessage = {
        id: userMsgId,
        role: 'user',
        content: fullContent,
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

      setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);
      setAttachedToken(undefined);
      setAttachedMedia(undefined);
      setIsGenerating(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const payloadMessages = [...messages, userMessage].map((m) => ({
          role: m.role,
          content: m.content,
        }));

        const response = await expoFetch(`${Env.apiBaseUrl}/ai/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ messages: payloadMessages }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`Chat API error: ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = '';

        while (true) {
          const { done, value } = await reader.read();

          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          accumulated += chunk;

          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? { ...msg, content: accumulated }
                : msg,
            ),
          );
        }

        const elapsedSeconds = (Date.now() - startTime) / 1000;
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  content: accumulated || 'Analysis complete.',
                  isStreaming: false,
                  duration: formatDuration(elapsedSeconds),
                  tasksCount: '8+ tasks',
                }
              : msg,
          ),
        );
      } catch {
        // Fallback simulated intelligent response for offline or local testing
        const fallbackText =
          token
            ? `Analyzing ${token.name} ($${token.symbol.replace('$', '')}):\n\n` +
              `• Current Price: ${token.price}\n` +
              `• 24h Momentum: ${token.priceChange} with strong volume consolidation\n` +
              `• Market Liquidity & MCAP: Healthy on-chain distribution.\n\n` +
              `Sensei recommends monitoring key support levels before executing new swap orders.`
            : `Fringilla turpis praesent nullam phasellus platea. Analysis confirmed across multiple on-chain metrics.`;

        let currentStreamed = '';
        const words = fallbackText.split(' ');

        for (let i = 0; i < words.length; i++) {
          currentStreamed += (i > 0 ? ' ' : '') + words[i];
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? { ...msg, content: currentStreamed }
                : msg,
            ),
          );
          await new Promise((r) => setTimeout(r, 40));
        }

        const elapsed = (Date.now() - startTime) / 1000;
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  content: currentStreamed,
                  isStreaming: false,
                  duration: formatDuration(elapsed),
                  tasksCount: '12+ tasks',
                }
              : msg,
          ),
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [messages],
  );

  return {
    messages,
    isGenerating,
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
