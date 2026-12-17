import { useChat } from '@ai-sdk/react';
import { generateId, getToolName, isToolUIPart, safeValidateUIMessages } from 'ai';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Env } from '@/config/environment';
import { Endpoints } from '@/services/api/endpoints';
import { createChat, getChatHistory, syncChatMessages } from '@/services/chat/chatApi';
import { authenticatedChatFetch } from '@/services/chat/authenticatedChatFetch';
import { ChatHistorySync } from '@/services/chat/chatHistorySync';
import { chatMessageText } from '@/services/chat/chatProtocol';
import { createChatTransport } from '@/services/chat/chatTransport';
import { formatDuration } from '../domain/chatHelpers';
import { chatResponseErrorMessage } from '../domain/chatErrors';
import {
  cardLoadingSchema,
  otakuCardSchema,
  parseOtakuStructuredMessage,
  type CardLoadingState,
  type OtakuCard,
} from '../domain/structuredOutputSchema';
import type { AttachedMedia, AttachedToken, ChatMessage, ChatUIMessage, ToolCallItem } from '../domain/chatTypes';
import type { TokenLaunchSubmitDraft } from '../components/cards/SocialAndOrderCards';
import type { TokenCleanupSubmitSelection } from '../components/cards/TokenCleanupChatCard';
import { prepareTokenCleanup } from '@/services/cleanup/cleanupApi';
import { prepareStudioTokenLaunch, submitSignedStudioLaunch } from '@/services/studio/studioApi';
import { signingEnclave, SigningEnclaveError } from '@/services/tx-enclave/signingEnclave';
import {
  assistantTxProposalSchema,
  type AssistantTxProposal,
  type DecodedTransactionSummary,
} from '@/services/tx-firewall/txFirewallTypes';
import { walletAccountService } from '@/services/wallet/walletAccountService';

function extractNativeDataCardRaw(parts: ChatUIMessage['parts']): OtakuCard | undefined {
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const part = parts[i];

    if (part !== undefined && part.type === 'data-otaku-card') {
      return part.data;
    }
  }

  return undefined;
}

function extractCardLoading(parts: ChatUIMessage['parts']): CardLoadingState | undefined {
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const part = parts[i];

    if (part !== undefined && part.type === 'data-card-loading') {
      return part.data;
    }
  }

  return undefined;
}

function newConversation(chatId?: string, onTitleUpdated?: (title: string) => void) {
  return {
    sdkId: chatId ?? generateId(),
    initialChatId: chatId,
    history: new ChatHistorySync({ createChat, syncChatMessages }, chatId, onTitleUpdated),
  };
}

export function useChatSession(initialToken?: AttachedToken, chatId?: string) {
  const [sessionTitle, setSessionTitle] = useState<string>();
  const [conversation, setConversation] = useState(() => newConversation(chatId, setSessionTitle));
  const conversationRef = useRef(conversation);
  conversationRef.current = conversation;
  const routeChatIdRef = useRef(chatId);
  const startedAtRef = useRef(0);
  const busyRef = useRef(false);
  const historyLoadRef = useRef(0);
  const cleanupProposalQueueRef = useRef<AssistantTxProposal[]>([]);

  const parsedCacheRef = useRef(
    new Map<
      string,
      {
        rawText: string;
        streaming: boolean;
        rawNativeCard: OtakuCard | undefined;
        content: string;
        card: OtakuCard;
      }
    >(),
  );

  const [isLoadingHistory, setIsLoadingHistory] = useState(chatId !== undefined);
  const [historyError, setHistoryError] = useState<string>();
  const [saveError, setSaveError] = useState<string>();
  const [requestError, setRequestError] = useState<string>();
  const [durations, setDurations] = useState<Record<string, string>>({});
  const [attachedToken, setAttachedToken] = useState(initialToken);
  const [attachedMedia, setAttachedMedia] = useState<AttachedMedia>();
  const [pendingTxProposal, setPendingTxProposal] = useState<AssistantTxProposal | null>(null);
  const [approvalSummary, setApprovalSummary] = useState<DecodedTransactionSummary | null>(null);
  const [isPreparingApproval, setIsPreparingApproval] = useState(false);
  const [isApprovingTx, setIsApprovingTx] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [txConfirmationNotice, setTxConfirmationNotice] = useState<string | null>(null);

  const transport = useMemo(() => createChatTransport({
    api: `${Env.apiBaseUrl}${Endpoints.ai.chat}`,
    fetch: authenticatedChatFetch,
  }), []);

  const saveMessages = useCallback(async (session: typeof conversation, messages: ChatUIMessage[]) => {
    try {
      await session.history.save(messages);

      if (conversationRef.current === session) setSaveError(undefined);
    } catch (cause: unknown) {
      console.warn('[useChatSession] History save failed:', cause instanceof Error ? cause.name : 'Unknown error');

      if (conversationRef.current === session) {
        setSaveError('Your reply is ready, but this conversation could not be saved.');
      }
    }
  }, []);

  const {
    messages: sdkMessages,
    sendMessage: sendSdkMessage,
    setMessages,
    status,
    error,
    clearError,
    stop,
    regenerate,
  } = useChat<ChatUIMessage>({
    id: conversation.sdkId,
    transport,
    throttle: 16,
    dataPartSchemas: {
      'otaku-card': otakuCardSchema,
      'card-loading': cardLoadingSchema,
      'tx-proposal': assistantTxProposalSchema,
    },
    onData: (part) => {
      if (part.type === 'data-tx-proposal') {
        setPendingTxProposal(part.data);
        setApprovalError(null);
        setTxConfirmationNotice(null);
      }
    },
    onError: (cause) => {
      console.warn('[useChatSession] Response failed:', cause.name);
    },
    onFinish: ({ message, messages, isAbort, isDisconnect, isError }) => {
      if (isAbort || isDisconnect || isError) return;

      if (startedAtRef.current > 0) {
        setDurations((current) => ({
          ...current,
          [message.id]: formatDuration((Date.now() - startedAtRef.current) / 1000),
        }));
      }

      // Saving is independent of stream success; never replace a completed reply.
      void saveMessages(conversation, messages);
    },
  });

  const isGenerating = status === 'submitted' || status === 'streaming';

  useEffect(() => {
    busyRef.current = isGenerating;
  }, [isGenerating]);

  useEffect(() => {
    if (routeChatIdRef.current === chatId) return;
    routeChatIdRef.current = chatId;
    void stop();

    const next = newConversation(chatId, (title) => {
      if (conversationRef.current === next) setSessionTitle(title);
    });

    conversationRef.current = next;
    setConversation(next);
    setSaveError(undefined);
    setRequestError(undefined);
    setSessionTitle(undefined);
    setDurations({});
  }, [chatId, stop]);

  const loadHistory = useCallback(async () => {
    const session = conversation;
    const loadId = ++historyLoadRef.current;
    setHistoryError(undefined);

    if (session.initialChatId === undefined) {
      setIsLoadingHistory(false);

      return;
    }

    setIsLoadingHistory(true);

    try {
      const history = await getChatHistory(session.initialChatId);

      if (conversationRef.current !== session || historyLoadRef.current !== loadId) return;

      if (history.chat.title.trim()) {
        setSessionTitle(history.chat.title.trim());
      }

      const validated = await safeValidateUIMessages<ChatUIMessage>({
        messages: history.messages.map((message) => ({
          id: message.id,
          role: message.role,
          parts: message.parts,
          metadata: { createdAt: Date.parse(message.createdAt) || 0 },
        })),
        dataSchemas: {
          'otaku-card': otakuCardSchema,
          'card-loading': cardLoadingSchema,
          'tx-proposal': assistantTxProposalSchema,
        },
      });

      if (conversationRef.current !== session || historyLoadRef.current !== loadId) return;

      if (validated.success) {
        setMessages(validated.data);
      } else {
        console.warn('[useChatSession] History UI message validation fallback:', validated.error.message);
        setMessages(history.messages.map((message) => ({
          id: message.id,
          role: message.role,
          parts: [{ type: 'text', text: message.content }],
          metadata: { createdAt: Date.parse(message.createdAt) || 0 },
        })));
      }
    } catch (cause: unknown) {
      console.warn('[useChatSession] History load failed:', cause instanceof Error ? cause.name : 'Unknown error');

      if (conversationRef.current === session && historyLoadRef.current === loadId) {
        setHistoryError('This conversation could not be loaded. Please try again.');
      }
    } finally {
      if (conversationRef.current === session && historyLoadRef.current === loadId) setIsLoadingHistory(false);
    }
  }, [conversation, setMessages]);

  useEffect(() => {
    void loadHistory();

    return () => {
      historyLoadRef.current += 1;
      void stop();
    };
  }, [loadHistory, stop]);

  const resetChat = useCallback(() => {
    void stop();

    const next = newConversation(undefined, (title) => {
      if (conversationRef.current === next) setSessionTitle(title);
    });

    conversationRef.current = next;
    setConversation(next);
    setAttachedToken(undefined);
    setAttachedMedia(undefined);
    setHistoryError(undefined);
    setSaveError(undefined);
    setRequestError(undefined);
    setSessionTitle(undefined);
    setDurations({});
    setPendingTxProposal(null);
    setApprovalSummary(null);
    setApprovalError(null);
    setTxConfirmationNotice(null);
    setIsPreparingApproval(false);
    setIsApprovingTx(false);
    cleanupProposalQueueRef.current = [];
    signingEnclave.clearPending();
    busyRef.current = false;
  }, [stop]);

  const sendMessage = useCallback(async (text: string, media?: AttachedMedia, token?: AttachedToken) => {
    if (busyRef.current || isLoadingHistory || historyError || (!text.trim() && !media && !token)) return;

    if (media && !media.dataUrl) {
      setRequestError('Please attach the image again before sending.');

      return;
    }

    const prompt = text.trim() || (media ? 'Describe this image.' : 'Tell me about this token.');

    const content = token ? `${prompt}\n\n[CONTEXT:${JSON.stringify({
      address: token.address, symbol: token.symbol, name: token.name,
    })}]` : prompt;

    const parts: ChatUIMessage['parts'] = [{ type: 'text', text: content }];

    if (media?.dataUrl) parts.push({
      type: 'file', mediaType: media.type ?? 'image/jpeg', url: media.dataUrl, filename: media.name,
    });

    clearError();
    setRequestError(undefined);
    setAttachedToken(undefined);
    setAttachedMedia(undefined);
    startedAtRef.current = Date.now();
    busyRef.current = true;
    const session = conversation;

    try {
      await sendSdkMessage({
        parts,
        metadata: {
          createdAt: startedAtRef.current,
          attachedMedia: media ? { ...media, dataUrl: undefined } : undefined,
          attachedToken: token,
        },
      });
    } finally {
      if (conversationRef.current === session) busyRef.current = false;
    }
  }, [clearError, sendSdkMessage, isLoadingHistory, historyError, conversation]);

  const retryResponse = useCallback(async () => {
    if (busyRef.current) return;
    clearError();
    startedAtRef.current = Date.now();
    busyRef.current = true;
    const session = conversation;

    try {
      await regenerate();
    } finally {
      if (conversationRef.current === session) busyRef.current = false;
    }
  }, [clearError, regenerate, conversation]);

  const messages = useMemo((): ChatMessage[] => sdkMessages.map((message, index) => {
    const streaming = isGenerating && index === sdkMessages.length - 1 && message.role === 'assistant';
    const rawText = chatMessageText(message);

    const tools: ToolCallItem[] = message.parts.filter(isToolUIPart).map((part) => ({
      id: part.toolCallId,
      toolName: getToolName(part),
      status: part.state === 'output-available' ? 'success'
        : part.state === 'output-error' || part.state === 'output-denied' ? 'failed' : 'calling',
    }));

    const rawNativeCard = extractNativeDataCardRaw(message.parts);
    const cardLoading = message.role === 'assistant' ? extractCardLoading(message.parts) : undefined;
    let parsedAssistant: { content: string; card: OtakuCard } | undefined;

    if (message.role === 'assistant') {
      const cached = parsedCacheRef.current.get(message.id);

      if (
        cached !== undefined
        && cached.rawText === rawText
        && cached.streaming === streaming
        && cached.rawNativeCard === rawNativeCard
      ) {
        parsedAssistant = cached;
      } else {
        const parsed = parseOtakuStructuredMessage(rawText, streaming);
        const validatedNative = rawNativeCard !== undefined ? otakuCardSchema.safeParse(rawNativeCard) : undefined;
        const card = validatedNative?.success ? validatedNative.data : parsed.card;

        parsedAssistant = {
          content: parsed.content,
          card,
        };
        parsedCacheRef.current.set(message.id, {
          rawText,
          streaming,
          rawNativeCard,
          content: parsedAssistant.content,
          card: parsedAssistant.card,
        });
      }
    }

    return {
      id: message.id,
      role: message.role,
      content: parsedAssistant !== undefined ? parsedAssistant.content : rawText.split('\n\n[CONTEXT:')[0],
      card: parsedAssistant?.card,
      cardLoading,
      createdAt: message.metadata?.createdAt ?? 0,
      attachedMedia: message.metadata?.attachedMedia,
      attachedToken: message.metadata?.attachedToken,
      tools,
      tasksCount: tools.length ? `${tools.length} ${tools.length === 1 ? 'task' : 'tasks'}` : undefined,
      duration: durations[message.id],
      isStreaming: streaming,
    };
  }), [sdkMessages, isGenerating, durations]);

  const reviewPendingProposal = useCallback(async () => {
    if (pendingTxProposal === null || isPreparingApproval) return;

    const activeAddress = walletAccountService.getActiveAddress();

    if (!activeAddress) {
      setApprovalError('No active wallet account found.');

      return;
    }

    setIsPreparingApproval(true);
    setApprovalError(null);

    try {
      const summary = await signingEnclave.prepareAssistantApproval(
        pendingTxProposal.transactionBase64,
        activeAddress,
      );

      setApprovalSummary(summary);
    } catch (cause) {
      const msg =
        cause instanceof SigningEnclaveError
          ? cause.message
          : 'Transaction failed local security verification.';

      setApprovalError(msg);
      setRequestError(`Blocked by security firewall: ${msg}`);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [pendingTxProposal, isPreparingApproval]);

  const launchTokenFromCard = useCallback(async (draft: TokenLaunchSubmitDraft) => {
    if (isPreparingApproval) return;

    const activeAddress = walletAccountService.getActiveAddress();

    if (!activeAddress) {
      setApprovalError('No active wallet account found.');

      return;
    }

    setIsPreparingApproval(true);
    setApprovalError(null);
    setRequestError(undefined);
    setTxConfirmationNotice(null);

    try {
      const prepared = await prepareStudioTokenLaunch({
        name: draft.name,
        ticker: draft.ticker,
        description: draft.description,
        preset: draft.preset,
        websiteUrl: draft.websiteUrl ?? undefined,
        twitterUrl: draft.twitterUrl ?? undefined,
        telegramUrl: draft.telegramUrl ?? undefined,
      });

      setPendingTxProposal(prepared.proposal);
      setMessages((prev) => {
        const next = [...prev];

        for (let i = next.length - 1; i >= 0; i -= 1) {
          const msg = next[i];

          if (msg?.role === 'assistant') {
            const hasLaunchCard = msg.parts.some(
              (part) => part.type === 'data-otaku-card' && part.data.type === 'token_launch',
            );

            const updatedParts: ChatUIMessage['parts'] = hasLaunchCard
              ? msg.parts.map((part) =>
                  part.type === 'data-otaku-card' && part.data.type === 'token_launch'
                    ? { type: 'data-otaku-card', data: prepared.card }
                    : part,
                )
              : [...msg.parts, { type: 'data-otaku-card', data: prepared.card }];

            next[i] = { ...msg, parts: updatedParts };
            break;
          }
        }

        return next;
      });

      const summary = await signingEnclave.prepareAssistantApproval(
        prepared.proposal.transactionBase64,
        activeAddress,
      );

      setApprovalSummary(summary);
    } catch (cause) {
      const msg =
        cause instanceof SigningEnclaveError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : 'Unable to prepare Jupiter Studio launch transaction.';

      setApprovalError(msg);
      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval, setMessages]);

  const prepareCleanupFromCard = useCallback(async (selection: TokenCleanupSubmitSelection) => {
    if (isPreparingApproval) return;

    const activeAddress = walletAccountService.getActiveAddress();

    if (!activeAddress) {
      setApprovalError('No active wallet account found.');

      return;
    }

    setIsPreparingApproval(true);
    setApprovalError(null);
    setRequestError(undefined);
    setTxConfirmationNotice(null);

    try {
      const prepared = await prepareTokenCleanup({
        mode: selection.mode,
        tokenAccounts: selection.tokenAccounts,
      });

      const firstProposal = prepared.proposals[0];

      if (!firstProposal) {
        setRequestError('No eligible token cleanup transaction batch was produced.');

        return;
      }

      cleanupProposalQueueRef.current = prepared.proposals.slice(1);
      setPendingTxProposal(firstProposal);
      setMessages((prev) => {
        const next = [...prev];

        for (let i = next.length - 1; i >= 0; i -= 1) {
          const msg = next[i];

          if (msg?.role === 'assistant') {
            const hasCleanupCard = msg.parts.some(
              (part) => part.type === 'data-otaku-card' && part.data.type === 'token_cleanup',
            );

            const updatedParts: ChatUIMessage['parts'] = hasCleanupCard
              ? msg.parts.map((part) =>
                  part.type === 'data-otaku-card' && part.data.type === 'token_cleanup'
                    ? { type: 'data-otaku-card', data: prepared.card }
                    : part,
                )
              : [...msg.parts, { type: 'data-otaku-card', data: prepared.card }];

            next[i] = { ...msg, parts: updatedParts };
            break;
          }
        }

        return next;
      });

      const summary = await signingEnclave.prepareAssistantApproval(
        firstProposal.transactionBase64,
        activeAddress,
      );

      setApprovalSummary(summary);
    } catch (cause) {
      const msg =
        cause instanceof SigningEnclaveError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : 'Unable to prepare token cleanup transaction.';

      setApprovalError(msg);
      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval, setMessages]);

  const approvePendingTx = useCallback(async (pinOverride?: string) => {
    if (approvalSummary === null || isApprovingTx) return;

    setIsApprovingTx(true);
    setApprovalError(null);

    try {
      const currentProposal = pendingTxProposal;
      const isStudioLaunch = currentProposal?.submitMode === 'jupiter_studio';

      const result = await signingEnclave.executeApprovedEnvelope({
        approvalId: approvalSummary.approvalId,
        expectedDigestHex: approvalSummary.txDigestHex,
        pinOverride,
        customBroadcaster: isStudioLaunch
          ? async (signedTxBase64) => {
              const submitted = await submitSignedStudioLaunch({
                signedTransaction: signedTxBase64,
                content: currentProposal.studioMeta?.content,
              });

              return submitted.mint;
            }
          : undefined,
      });

      setApprovalSummary(null);

      const remaining = cleanupProposalQueueRef.current;

      if (remaining.length > 0) {
        const nextProposal = remaining[0];
        cleanupProposalQueueRef.current = remaining.slice(1);
        setPendingTxProposal(nextProposal ?? null);
        setTxConfirmationNotice(
          `Batch confirmed (${result.signature.slice(0, 8)}…). Tap Review & Approve for the next batch.`,
        );
      } else {
        setPendingTxProposal(null);
        setTxConfirmationNotice(
          isStudioLaunch
            ? `Token launched on Jupiter Studio! Mint: ${result.signature}`
            : currentProposal?.kind === 'token_cleanup'
              ? `SOL rent reclaimed! Signature: ${result.signature}`
              : `Transaction confirmed. Signature: ${result.signature}`,
        );
      }
    } catch (cause) {
      const msg =
        cause instanceof SigningEnclaveError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : 'Transaction approval failed.';

      setApprovalError(msg);
    } finally {
      setIsApprovingTx(false);
    }
  }, [approvalSummary, isApprovingTx, pendingTxProposal]);

  const dismissTxApproval = useCallback(() => {
    signingEnclave.clearPending();
    setApprovalSummary(null);
    setApprovalError(null);
  }, []);

  return {
    messages, isGenerating, isLoadingHistory, historyError, saveError,
    error: error ? chatResponseErrorMessage(error) : requestError,
    canRetryResponse: Boolean(error),
    chatId: conversation.history.chatId,
    chatTitle: sessionTitle,
    sendMessage, resetChat, retryResponse, retryHistory: loadHistory,
    retrySave: () => saveMessages(conversation, []),
    stopResponse: stop,
    attachedToken, setAttachedToken,
    removeAttachedToken: () => setAttachedToken(undefined),
    attachedMedia, setAttachedMedia,
    removeAttachedMedia: () => setAttachedMedia(undefined),
    pendingTxProposal,
    approvalSummary,
    isPreparingApproval,
    isApprovingTx,
    approvalError,
    txConfirmationNotice,
    dismissConfirmationNotice: () => setTxConfirmationNotice(null),
    reviewPendingProposal,
    launchTokenFromCard,
    prepareCleanupFromCard,
    approvePendingTx,
    dismissTxApproval,
  };
}
