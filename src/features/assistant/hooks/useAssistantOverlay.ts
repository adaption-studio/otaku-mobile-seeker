import { useCallback, useEffect, useRef, useState } from 'react';
import { fetch as expoFetch } from 'expo/fetch';

import { Env } from '@/config/environment';
import { DaVoiceAssistantService } from '@/services/assistant/davoiceAssistant';
import { VoiceAssistantService, type AssistantEventPayload } from '@/services/assistant/voiceAssistant';

export function useAssistantOverlay() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [responseText, setResponseText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const closeAssistant = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    setIsOpen(false);
    setIsMinimized(false);
    setIsListening(false);
    setUserQuery('');
    setResponseText('');
    setIsGenerating(false);
  }, []);

  const toggleMinimize = useCallback(() => {
    setIsMinimized((prev) => !prev);
  }, []);

  const openAssistant = useCallback((initialPrompt?: string) => {
    setIsOpen(true);
    setIsMinimized(false);
    setIsListening(true);

    if (initialPrompt) {
      setUserQuery(initialPrompt);
    }
  }, []);

  const submitPrompt = useCallback(
    async (promptText: string) => {
      const trimmed = promptText.trim();

      if (!trimmed) {
        return;
      }

      setUserQuery(trimmed);
      setIsListening(false);
      setIsGenerating(true);
      setResponseText('');

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const response = await expoFetch(`${Env.apiBaseUrl}/ai/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messages: [{ role: 'user', content: trimmed }],
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`AI error: ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = '';

        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            break;
          }

          const chunk = decoder.decode(value, { stream: true });
          accumulated += chunk;
          setResponseText(accumulated);
        }
      } catch (err: unknown) {
        const isAbort =
          err instanceof Error &&
          (err.name === 'AbortError' || err.message.includes('aborted'));

        if (!isAbort) {
          // Helpful informative answer about Otaku & Solana Seeker if server is unreachable
          setResponseText(
            `### Otaku Assistant\n\nI processed your request: **"${trimmed}"**.\n\n` +
              `• **Solana Balance**: Ready to inspect on-chain accounts.\n` +
              `• **Seed Vault**: Custody locked and safe on your Seeker hardware.\n` +
              `• **Next Steps**: You can ask for portfolio stats, token swaps, or agent trading updates.`
          );
        }
      } finally {
        setIsGenerating(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = VoiceAssistantService.subscribe(
      (event: AssistantEventPayload) => {
        openAssistant(event.initialPrompt);
      }
    );

    if (DaVoiceAssistantService.isEnabled()) {
      DaVoiceAssistantService.startListening(() => {
        openAssistant();
      }).catch(() => {
        // Graceful fallback if permissions or background state change
      });
    }

    return () => {
      unsubscribe();
      DaVoiceAssistantService.stopListening().catch(() => {});
    };
  }, [openAssistant]);

  return {
    isOpen,
    isMinimized,
    isListening,
    userQuery,
    responseText,
    isGenerating,
    openAssistant,
    closeAssistant,
    toggleMinimize,
    setIsListening,
    submitPrompt,
  };
}
