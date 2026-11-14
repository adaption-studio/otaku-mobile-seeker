import { useCallback, useEffect, useRef, useState } from 'react';

import { DaVoiceAssistantService } from '@/services/assistant/davoiceAssistant';
import {
  VoiceAssistantService,
  type AssistantAttachment,
  type AssistantEventPayload,
  type AssistantQueryPayload,
} from '@/services/assistant/voiceAssistant';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';
import { streamDummyAssistantReply } from '../dummyReply';

function buildDefaultAttachmentPrompt(attachments: ReadonlyArray<AssistantAttachment>): string {
  const firstKind = attachments[0]?.kind;

  if (firstKind === 'screen') {
    return 'Analyze this screenshot';
  }

  if (firstKind === 'photos') {
    return 'Analyze this photo';
  }

  if (firstKind === 'camera') {
    return 'Analyze this camera photo';
  }

  return 'Analyze this file';
}

export function useAssistantOverlay() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [responseText, setResponseText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const [isFirstTimeUser, setIsFirstTimeUser] = useState(
    () => !(nonSecretStorage.getBoolean(StorageKeys.assistantHasChatted) ?? false)
  );

  const [pendingAttachments, setPendingAttachments] = useState<AssistantAttachment[]>([]);
  const [sentAttachments, setSentAttachments] = useState<AssistantAttachment[]>([]);
  const pendingAttachmentsRef = useRef<AssistantAttachment[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);

  const markAssistantChatCompleted = useCallback(() => {
    nonSecretStorage.setBoolean(StorageKeys.assistantHasChatted, true);
    setIsFirstTimeUser(false);
  }, []);

  const addPendingAttachment = useCallback((attachment: AssistantAttachment) => {
    setPendingAttachments((prev) => {
      const next = [...prev, attachment];
      pendingAttachmentsRef.current = next;

      return next;
    });
  }, []);

  const removePendingAttachment = useCallback((index: number) => {
    setPendingAttachments((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      pendingAttachmentsRef.current = next;

      return next;
    });
  }, []);

  const closeAssistant = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    pendingAttachmentsRef.current = [];
    setIsOpen(false);
    setIsMinimized(false);
    setIsListening(false);
    setUserQuery('');
    setResponseText('');
    setIsGenerating(false);
    setPendingAttachments([]);
    setSentAttachments([]);
  }, []);

  const toggleMinimize = useCallback(() => {
    setIsMinimized((prev) => !prev);
  }, []);

  const cancelGeneration = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);
    setResponseText((current) => {
      if (!current) {
        setUserQuery('');
      }

      return current;
    });
  }, []);

  /** Streams a temporary dummy reply for the prompt to the RN overlay. */
  const submitPrompt = useCallback((promptText: string) => {
    const trimmed = promptText.trim();
    const attachmentsSnapshot = [...pendingAttachmentsRef.current];

    if (trimmed.length === 0 && attachmentsSnapshot.length === 0) {
      return;
    }

    const effectivePrompt =
      trimmed.length > 0 ? trimmed : buildDefaultAttachmentPrompt(attachmentsSnapshot);

    markAssistantChatCompleted();
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    pendingAttachmentsRef.current = [];
    setPendingAttachments([]);
    setSentAttachments(attachmentsSnapshot);
    setUserQuery(effectivePrompt);
    setIsListening(false);
    setResponseText('');
    setIsGenerating(true);

    streamDummyAssistantReply({
      prompt: effectivePrompt,
      attachments: attachmentsSnapshot,
      signal: controller.signal,
      onUpdate: (text) => {
        if (abortControllerRef.current !== controller) {
          return;
        }

        setResponseText(text);
      },
    })
      .finally(() => {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsGenerating(false);
        }
      });
  }, [markAssistantChatCompleted]);

  /** Handles a query from the NATIVE overlay: stream dummy reply back to Kotlin. */
  const runNativeQuery = useCallback(async (payload: AssistantQueryPayload) => {
    markAssistantChatCompleted();
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    await VoiceAssistantService.setAssistantThinking(true);

    try {
      await streamDummyAssistantReply({
        prompt: payload.query,
        attachments: payload.attachments,
        signal: controller.signal,
        onUpdate: (text, isFinal) => {
          if (abortControllerRef.current !== controller) {
            return;
          }

          void VoiceAssistantService.updateAssistantResponse(text, isFinal);
        },
      });
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        await VoiceAssistantService.setAssistantThinking(false);
      }
    }
  }, [markAssistantChatCompleted]);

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

    const unsubscribeCancel = VoiceAssistantService.subscribeToCancel(() => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      void VoiceAssistantService.setAssistantThinking(false);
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
      unsubscribeCancel();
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
    isFirstTimeUser,
    pendingAttachments,
    sentAttachments,
    addPendingAttachment,
    removePendingAttachment,
    openAssistant,
    closeAssistant,
    cancelGeneration,
    toggleMinimize,
    setIsListening,
    submitPrompt,
  };
}
