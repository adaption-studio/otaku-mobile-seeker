import { useCallback, useEffect, useRef, useState } from 'react';

import { DaVoiceAssistantService } from '@/services/assistant/davoiceAssistant';
import { VoiceAssistantService, type AssistantEventPayload } from '@/services/assistant/voiceAssistant';
import { getDummyResponse } from '../domain/dummyResponses';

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
    setIsListening(false);

    if (initialPrompt && initialPrompt.trim()) {
      const trimmed = initialPrompt.trim();
      setUserQuery(trimmed);
      setResponseText(getDummyResponse(trimmed));
      setIsGenerating(false);
    }
  }, []);

  const submitPrompt = useCallback(
    (promptText: string) => {
      const trimmed = promptText.trim();

      if (!trimmed) {
        return;
      }

      setUserQuery(trimmed);
      setIsListening(false);
      setIsGenerating(false);

      // Instant dummy response: responds immediately inside the overlay without opening the app
      const response = getDummyResponse(trimmed);
      setResponseText(response);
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
