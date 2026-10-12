import { useCallback, useEffect, useRef, useState } from 'react';

import { DaVoiceAssistantService } from '@/services/assistant/davoiceAssistant';
import {
  VoiceAssistantService,
  type AssistantAttachment,
  type AssistantEventPayload,
  type AssistantQueryPayload,
} from '@/services/assistant/voiceAssistant';
import { streamChat, type ChatStreamMessage, type ChatStreamPart } from '@/services/chat/chatStream';

function toParts(query: string, attachments: AssistantAttachment[]): ChatStreamPart[] {
  const parts: ChatStreamPart[] = [{ type: 'text', text: query }];

  for (const attachment of attachments) {
    parts.push({ type: 'file', mediaType: attachment.mediaType, url: attachment.dataUrl, filename: attachment.name });
  }

  return parts;
}

export function useAssistantOverlay() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [responseText, setResponseText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const closeAssistant = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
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

  /** Streams a reply for the prompt, forwarding deltas to the RN overlay. */
  const submitPrompt = useCallback((promptText: string) => {
    const trimmed = promptText.trim();

    if (trimmed.length === 0) {
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setUserQuery(trimmed);
    setIsListening(false);
    setResponseText('');
    setIsGenerating(true);

    const messages: ChatStreamMessage[] = [
      { id: `assistant-user-${Date.now()}`, role: 'user', parts: toParts(trimmed, []) },
    ];

    streamChat({
      messages,
      signal: controller.signal,
      callbacks: { onTextDelta: (delta) => setResponseText((prev) => prev + delta) },
    })
      .then((finalText) => setResponseText((prev) => (prev.length > 0 ? prev : finalText)))
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        console.error('[useAssistantOverlay] Assistant stream failed:', cause);
        setResponseText(cause instanceof Error ? `⚠️ ${cause.message}` : '⚠️ The assistant is unavailable.');
      })
      .finally(() => {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsGenerating(false);
        }
      });
  }, []);

  /** Handles a query from the NATIVE overlay: stream + push text back to Kotlin. */
  const runNativeQuery = useCallback(async (payload: AssistantQueryPayload) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    await VoiceAssistantService.setAssistantThinking(true);

    let accumulated = '';

    try {
      await streamChat({
        messages: [{ id: `assistant-native-${Date.now()}`, role: 'user', parts: toParts(payload.query, payload.attachments) }],
        signal: controller.signal,
        callbacks: {
          onTextDelta: (delta) => {
            accumulated += delta;
            void VoiceAssistantService.updateAssistantResponse(accumulated, false);
          },
        },
      });

      await VoiceAssistantService.updateAssistantResponse(accumulated.length > 0 ? accumulated : 'No response.', true);
    } catch (cause: unknown) {
      if (!controller.signal.aborted) {
        console.error('[useAssistantOverlay] Native assistant query failed:', cause);
        await VoiceAssistantService.updateAssistantResponse(
          cause instanceof Error ? `⚠️ ${cause.message}` : '⚠️ The assistant is unavailable.',
          true,
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }

      await VoiceAssistantService.setAssistantThinking(false);
    }
  }, []);

  const openAssistant = useCallback(
    (initialPrompt?: string) => {
      setIsOpen(true);
      setIsMinimized(false);
      setIsListening(false);

      if (initialPrompt !== undefined && initialPrompt.trim().length > 0) {
        submitPrompt(initialPrompt);
      }
    },
    [submitPrompt],
  );

  useEffect(() => {
    const unsubscribe = VoiceAssistantService.subscribe((event: AssistantEventPayload) => {
      openAssistant(event.initialPrompt);
    });

    const unsubscribeQuery = VoiceAssistantService.subscribeToQuery((payload) => {
      void runNativeQuery(payload);
    });

    if (DaVoiceAssistantService.isEnabled()) {
      DaVoiceAssistantService.startListening(() => {
        openAssistant();
      }).catch((cause: unknown) => {
        console.warn('[useAssistantOverlay] Wake word unavailable:', cause);
      });
    }

    return () => {
      unsubscribe();
      unsubscribeQuery();
      DaVoiceAssistantService.stopListening().catch((cause: unknown) => {
        console.warn('[useAssistantOverlay] Failed to stop wake word listening:', cause);
      });
    };
  }, [openAssistant, runNativeQuery]);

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
