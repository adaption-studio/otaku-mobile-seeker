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
import { formatDuration, formatVideoClock, inferAttachmentKind } from '../domain/chatHelpers';
import { chatResponseErrorMessage } from '../domain/chatErrors';
import {
  cardLoadingSchema,
  otakuCardSchema,
  parseOtakuStructuredMessage,
  type CardLoadingState,
  type OtakuCard,
} from '../domain/structuredOutputSchema';
import type { AttachedMedia, AttachedToken, ChatMessage, ChatUIMessage, ToolCallItem } from '../domain/chatTypes';
import type {
  DcaScheduleCardData,
  LimitOrderCardData,
  TokenLaunchSubmitDraft,
} from '../components/cards/SocialAndOrderCards';
import type { TokenCleanupSubmitSelection } from '../components/cards/TokenCleanupChatCard';
import type {
  DcaOrdersListItemData,
  LimitOrdersListItemData,
  PerpPositionCardItem,
  PredictionPositionCardItem,
  StudioFeesCardData,
} from '../components/cards/PositionAndFeeCards';
import type {
  EnterYieldSubmitInput,
  ExitYieldSubmitInput,
  ManageYieldSubmitInput,
} from '../components/cards/YieldCards';
import {
  buildYieldProposalBroadcaster,
  getYieldConfirmationNotice,
  prepareEnterYield,
  prepareExitYield,
  prepareManageYield,
} from '@/services/yield/yieldApi';
import { prepareTokenCleanup } from '@/services/cleanup/cleanupApi';
import { prepareClosePerpPositionOrder } from '@/services/perps/perpsApi';
import {
  prepareClaimPredictionPosition,
  prepareClosePredictionPosition,
  submitSignedPredictionTransaction,
} from '@/services/prediction/predictionApi';
import {
  prepareClaimStudioCreatorFees,
  prepareStudioTokenLaunch,
  submitSignedStudioLaunch,
} from '@/services/studio/studioApi';
import {
  buildTriggerProposalBroadcaster,
  ensureTriggerSession,
  getTriggerConfirmationNotice,
  listTriggerDcaOrders,
  listTriggerLimitOrders,
  prepareTriggerCancelDcaOrder,
  prepareTriggerCancelLimitOrder,
  prepareTriggerDcaOrder,
  prepareTriggerLimitOrder,
  resolveLimitTriggerPriceUsd,
} from '@/services/trigger/triggerApi';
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
        const incoming = part.data;

        if (incoming.yieldMeta && incoming.yieldMeta.stepIndex > 0) {
          cleanupProposalQueueRef.current = [...cleanupProposalQueueRef.current, incoming];
        } else {
          cleanupProposalQueueRef.current = [];
          setPendingTxProposal(incoming);
          setApprovalError(null);
          setTxConfirmationNotice(null);
        }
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

    const hasFrames = Boolean(media?.frames && media.frames.length > 0);

    if (media && !media.dataUrl && !hasFrames) {
      setRequestError('Please attach the file again before sending.');

      return;
    }

    const mediaKind = media ? inferAttachmentKind(media) : undefined;

    const defaultMediaPrompt =
      mediaKind === 'video'
        ? 'Analyze this video clip.'
        : mediaKind === 'document'
          ? 'Analyze and summarize this document.'
          : 'Describe this image.';

    const prompt = text.trim() || (media ? defaultMediaPrompt : 'Tell me about this token.');

    const videoContextNote =
      media && mediaKind === 'video' && hasFrames
        ? `\n\n[VIDEO_ATTACHMENT: "${media.name ?? 'video.mp4'}"${
            formatVideoClock(media.durationMs) ? ` (${formatVideoClock(media.durationMs)})` : ''
          } — ${media.frames?.length ?? 0} sampled keyframes attached below in chronological order]`
        : '';

    const tokenContextNote = token
      ? `\n\n[CONTEXT:${JSON.stringify({
          address: token.address,
          symbol: token.symbol,
          name: token.name,
        })}]`
      : '';

    const content = `${prompt}${videoContextNote}${tokenContextNote}`;
    const parts: ChatUIMessage['parts'] = [{ type: 'text', text: content }];

    if (media && hasFrames && media.frames) {
      media.frames.forEach((frame, frameIdx) => {
        parts.push({
          type: 'file',
          mediaType: frame.mediaType || 'image/jpeg',
          url: frame.dataUrl,
          filename: `${media.name ?? 'video'}_frame_${frameIdx + 1}.jpg`,
        });
      });
    } else if (media?.dataUrl) {
      parts.push({
        type: 'file',
        mediaType: media.type ?? 'image/jpeg',
        url: media.dataUrl,
        filename: media.name,
      });
    }

    clearError();
    setRequestError(undefined);
    setAttachedToken(undefined);
    setAttachedMedia(undefined);
    startedAtRef.current = Date.now();
    busyRef.current = true;
    const session = conversation;

    const historyMedia: AttachedMedia | undefined = media
      ? {
          uri: media.kind === 'document' ? '' : media.uri,
          kind: mediaKind,
          name: media.name,
          type: media.type,
          size: media.size,
          durationMs: media.durationMs,
        }
      : undefined;

    try {
      await sendSdkMessage({
        parts,
        metadata: {
          createdAt: startedAtRef.current,
          attachedMedia: historyMedia,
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
      content:
        parsedAssistant !== undefined
          ? parsedAssistant.content
          : rawText.split('\n\n[VIDEO_ATTACHMENT:')[0]?.split('\n\n[CONTEXT:')[0] ?? '',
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
        platform: draft.platform,
        name: draft.name,
        ticker: draft.ticker,
        description: draft.description,
        preset: draft.preset,
        initialBuySol: draft.initialBuySol ?? undefined,
        bagsProtocol: draft.bagsProtocol,
        mayhemMode: draft.mayhemMode,
        imageUrl: draft.imageUrl ?? undefined,
        imageBytesBase64: draft.imageBytesBase64 ?? undefined,
        imageContentType: draft.imageContentType ?? undefined,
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
            : 'Unable to prepare token launch transaction.';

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

  const closePredictionFromCard = useCallback(async (item: PredictionPositionCardItem) => {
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
      const prepared = await prepareClosePredictionPosition(item.positionPubkey);
      const ctx = prepared.executionContext;
      const hasContext = ctx !== undefined && Object.keys(ctx).length > 0;

      const proposal: AssistantTxProposal = {
        id: `prop_pred_close_${item.positionPubkey.slice(0, 8)}`,
        kind: 'predict_close',
        transactionBase64: prepared.transaction,
        advisoryTitle: `Close Prediction: ${item.title}`,
        submitMode: hasContext ? 'jupiter_prediction' : 'rpc',
        predictionMeta: hasContext ? { executionContext: ctx } : undefined,
      };

      setPendingTxProposal(proposal);

      const summary = await signingEnclave.prepareAssistantApproval(
        proposal.transactionBase64,
        activeAddress,
      );

      setApprovalSummary(summary);
    } catch (cause) {
      const msg =
        cause instanceof SigningEnclaveError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : 'Unable to prepare prediction close transaction.';

      setApprovalError(msg);
      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval]);

  const claimPredictionFromCard = useCallback(async (item: PredictionPositionCardItem) => {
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
      const prepared = await prepareClaimPredictionPosition(item.positionPubkey);
      const ctx = prepared.executionContext;
      const hasContext = ctx !== undefined && Object.keys(ctx).length > 0;

      const proposal: AssistantTxProposal = {
        id: `prop_pred_claim_${item.positionPubkey.slice(0, 8)}`,
        kind: 'predict_claim',
        transactionBase64: prepared.transaction,
        advisoryTitle: `Claim Winnings: ${item.title}`,
        submitMode: hasContext ? 'jupiter_prediction' : 'rpc',
        predictionMeta: hasContext ? { executionContext: ctx } : undefined,
      };

      setPendingTxProposal(proposal);

      const summary = await signingEnclave.prepareAssistantApproval(
        proposal.transactionBase64,
        activeAddress,
      );

      setApprovalSummary(summary);
    } catch (cause) {
      const msg =
        cause instanceof SigningEnclaveError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : 'Unable to prepare prediction claim transaction.';

      setApprovalError(msg);
      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval]);

  const closePerpFromCard = useCallback(async (item: PerpPositionCardItem) => {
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
      const closingSide: 'buy' | 'sell' = item.side === 'long' ? 'sell' : 'buy';
      const formattedSize = item.sizeBase.toFixed(8).replace(/\.?0+$/u, '');

      const prepared = await prepareClosePerpPositionOrder({
        symbol: item.symbol,
        side: closingSide,
        size: formattedSize,
      });

      const proposal: AssistantTxProposal = {
        id: `prop_perp_close_${item.symbol}`,
        kind: 'perp_close',
        transactionBase64: prepared.transactionBase64,
        advisoryTitle: `Close ${item.sizeBase} ${item.symbol}-PERP (${item.side.toUpperCase()})`,
        submitMode: 'rpc',
      };

      setPendingTxProposal(proposal);

      const summary = await signingEnclave.prepareAssistantApproval(
        proposal.transactionBase64,
        activeAddress,
      );

      setApprovalSummary(summary);
    } catch (cause) {
      const msg =
        cause instanceof SigningEnclaveError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : 'Unable to prepare perpetual close transaction.';

      setApprovalError(msg);
      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval]);

  const claimStudioFeesFromCard = useCallback(async (card: StudioFeesCardData) => {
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
      const prepared = await prepareClaimStudioCreatorFees({
        mint: card.mintAddress ?? undefined,
        poolAddress: card.poolAddress,
        quoteSymbol: card.quoteSymbol === 'SOL' ? 'SOL' : 'USDC',
      });

      setPendingTxProposal(prepared.proposal);
      setMessages((prev) => {
        const next = [...prev];

        for (let i = next.length - 1; i >= 0; i -= 1) {
          const msg = next[i];

          if (msg?.role === 'assistant') {
            const hasFeesCard = msg.parts.some(
              (part) => part.type === 'data-otaku-card' && part.data.type === 'studio_fees',
            );

            const updatedParts: ChatUIMessage['parts'] = hasFeesCard
              ? msg.parts.map((part) =>
                  part.type === 'data-otaku-card' && part.data.type === 'studio_fees'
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
            : 'Unable to prepare Studio fee claim transaction.';

      setApprovalError(msg);
      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval, setMessages]);

  const replaceLatestCardOfType = useCallback(
    (cardType: OtakuCard['type'], nextCard: OtakuCard) => {
      setMessages((prev) => {
        const next = [...prev];

        for (let i = next.length - 1; i >= 0; i -= 1) {
          const msg = next[i];

          if (msg?.role === 'assistant') {
            const hasTarget = msg.parts.some(
              (part) => part.type === 'data-otaku-card' && part.data.type === cardType,
            );

            if (!hasTarget) {
              continue;
            }

            const updatedParts: ChatUIMessage['parts'] = msg.parts.map((part) =>
              part.type === 'data-otaku-card' && part.data.type === cardType
                ? { type: 'data-otaku-card', data: nextCard }
                : part,
            );

            next[i] = { ...msg, parts: updatedParts };
            break;
          }
        }

        return next;
      });
    },
    [setMessages],
  );

  const createLimitOrderFromCard = useCallback(async (card: LimitOrderCardData) => {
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
      await ensureTriggerSession();

      const prepared = await prepareTriggerLimitOrder({
        orderKind: card.orderKind,
        inputMint: card.inputMint,
        outputMint: card.outputMint,
        amountUi: card.amount,
        inputSymbol: card.inputSymbol,
        outputSymbol: card.outputSymbol,
        triggerPriceUsd: resolveLimitTriggerPriceUsd(card),
        tpPriceUsd: card.tpPriceUsd ?? undefined,
        slPriceUsd: card.slPriceUsd ?? undefined,
        expiresInDays: card.expiresInDays,
      });

      setPendingTxProposal(prepared.proposal);
      replaceLatestCardOfType('limit_order', prepared.card);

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
            : 'Unable to prepare Jupiter Trigger limit order.';

      setApprovalError(msg);
      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval, replaceLatestCardOfType]);

  const queueYieldProposals = useCallback(
    async (proposals: AssistantTxProposal[], fallbackMsg: string) => {
      const firstProposal = proposals[0];

      if (!firstProposal) {
        setRequestError(fallbackMsg);

        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        setApprovalError('No active wallet account found.');

        return;
      }

      cleanupProposalQueueRef.current = proposals.slice(1);
      setPendingTxProposal(firstProposal);

      const summary = await signingEnclave.prepareAssistantApproval(
        firstProposal.transactionBase64,
        activeAddress,
      );

      setApprovalSummary(summary);
    },
    [],
  );

  const enterYieldFromCard = useCallback(
    async (input: EnterYieldSubmitInput) => {
      if (isPreparingApproval) return;

      setIsPreparingApproval(true);
      setApprovalError(null);
      setRequestError(undefined);
      setTxConfirmationNotice(null);

      try {
        const proposals = await prepareEnterYield(input);
        await queueYieldProposals(proposals, 'No unsigned staking transaction was produced.');
      } catch (cause) {
        const msg =
          cause instanceof SigningEnclaveError
            ? cause.message
            : cause instanceof Error
              ? cause.message
              : 'Unable to prepare Solana staking transaction.';

        setApprovalError(msg);
        setRequestError(msg);
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval, queueYieldProposals],
  );

  const exitYieldFromCard = useCallback(
    async (input: ExitYieldSubmitInput) => {
      if (isPreparingApproval) return;

      setIsPreparingApproval(true);
      setApprovalError(null);
      setRequestError(undefined);
      setTxConfirmationNotice(null);

      try {
        const proposals = await prepareExitYield(input);
        await queueYieldProposals(proposals, 'No unsigned unstake transaction was produced.');
      } catch (cause) {
        const msg =
          cause instanceof SigningEnclaveError
            ? cause.message
            : cause instanceof Error
              ? cause.message
              : 'Unable to prepare unstake transaction.';

        setApprovalError(msg);
        setRequestError(msg);
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval, queueYieldProposals],
  );

  const manageYieldFromCard = useCallback(
    async (input: ManageYieldSubmitInput) => {
      if (isPreparingApproval) return;

      setIsPreparingApproval(true);
      setApprovalError(null);
      setRequestError(undefined);
      setTxConfirmationNotice(null);

      try {
        const proposals = await prepareManageYield(input);
        await queueYieldProposals(proposals, 'No unsigned yield manage transaction was produced.');
      } catch (cause) {
        const msg =
          cause instanceof SigningEnclaveError
            ? cause.message
            : cause instanceof Error
              ? cause.message
              : 'Unable to prepare yield action transaction.';

        setApprovalError(msg);
        setRequestError(msg);
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval, queueYieldProposals],
  );

  const cancelLimitOrderFromCard = useCallback(async (item: LimitOrdersListItemData) => {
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
      await ensureTriggerSession();
      const prepared = await prepareTriggerCancelLimitOrder(item.orderId);

      setPendingTxProposal(prepared.proposal);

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
            : 'Unable to prepare limit order cancellation.';

      setApprovalError(msg);
      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval]);

  const createDcaOrderFromCard = useCallback(async (card: DcaScheduleCardData) => {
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
      await ensureTriggerSession();

      const prepared = await prepareTriggerDcaOrder({
        inputMint: card.inputMint,
        outputMint: card.outputMint,
        totalAmountUi: card.totalAmount,
        inputSymbol: card.inputSymbol,
        outputSymbol: card.outputSymbol,
        orderCount: card.totalOrders,
        intervalSeconds: card.intervalSeconds ?? 86_400,
      });

      setPendingTxProposal(prepared.proposal);
      replaceLatestCardOfType('dca_schedule', prepared.card);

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
            : 'Unable to prepare Jupiter Trigger DCA schedule.';

      setApprovalError(msg);
      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval, replaceLatestCardOfType]);

  const cancelDcaOrderFromCard = useCallback(async (item: DcaOrdersListItemData) => {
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
      await ensureTriggerSession();
      const prepared = await prepareTriggerCancelDcaOrder(item.orderId);

      setPendingTxProposal(prepared.proposal);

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
            : 'Unable to prepare DCA cancellation.';

      setApprovalError(msg);
      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval]);

  const connectTriggerSession = useCallback(async () => {
    if (isPreparingApproval) return;

    setIsPreparingApproval(true);
    setApprovalError(null);
    setRequestError(undefined);

    try {
      await ensureTriggerSession();

      const [limitCard, dcaCard] = await Promise.all([
        listTriggerLimitOrders({ state: 'active' }),
        listTriggerDcaOrders({ state: 'active' }),
      ]);

      replaceLatestCardOfType('limit_orders_list', limitCard);
      replaceLatestCardOfType('dca_orders_list', dcaCard);
      setTxConfirmationNotice('Jupiter Trigger V2 authorized & live orders refreshed.');
    } catch (cause) {
      const msg =
        cause instanceof SigningEnclaveError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : 'Unable to authorize Jupiter Trigger V2 session.';

      setRequestError(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval, replaceLatestCardOfType]);

  const approvePendingTx = useCallback(async (pinOverride?: string) => {
    if (approvalSummary === null || isApprovingTx) return;

    setIsApprovingTx(true);
    setApprovalError(null);

    try {
      const currentProposal = pendingTxProposal;
      const isStudioLaunch = currentProposal?.submitMode === 'jupiter_studio';

      const isPredictionRelay =
        currentProposal?.submitMode === 'jupiter_prediction' &&
        currentProposal.predictionMeta?.executionContext !== undefined;

      const triggerBroadcaster = buildTriggerProposalBroadcaster(currentProposal);

      const yieldBroadcaster = currentProposal
        ? buildYieldProposalBroadcaster(currentProposal)
        : undefined;

      const customBroadcaster =
        triggerBroadcaster ??
        yieldBroadcaster ??
        (isStudioLaunch
          ? async (signedTxBase64: string) => {
              const submitted = await submitSignedStudioLaunch({
                signedTransaction: signedTxBase64,
                content: currentProposal.studioMeta?.content,
              });

              return submitted.mint;
            }
          : isPredictionRelay
            ? async (signedTxBase64: string) => {
                const submitted = await submitSignedPredictionTransaction({
                  signedTransaction: signedTxBase64,
                  executionContext: currentProposal.predictionMeta?.executionContext ?? {},
                });

                return submitted.signature;
              }
            : undefined);

      const result = await signingEnclave.executeApprovedEnvelope({
        approvalId: approvalSummary.approvalId,
        expectedDigestHex: approvalSummary.txDigestHex,
        pinOverride,
        customBroadcaster,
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
        const triggerNotice = getTriggerConfirmationNotice(currentProposal, result.signature);

        const yieldNotice = currentProposal
          ? getYieldConfirmationNotice(currentProposal, result.signature)
          : null;

        setTxConfirmationNotice(
          triggerNotice ??
            yieldNotice ??
            (isStudioLaunch
              ? `Token launched on Jupiter Studio! Mint: ${result.signature}`
              : currentProposal?.kind === 'token_launch'
                ? `Token launch confirmed on-chain! Signature: ${result.signature}`
                : currentProposal?.kind === 'token_cleanup'
                ? `SOL rent reclaimed! Signature: ${result.signature}`
                : currentProposal?.kind === 'studio_claim_fee'
                  ? `Studio creator fees claimed! Signature: ${result.signature}`
                  : currentProposal?.kind === 'predict_claim'
                    ? `Prediction winnings claimed! Signature: ${result.signature}`
                    : currentProposal?.kind === 'predict_close'
                      ? `Prediction position closed! Signature: ${result.signature}`
                      : currentProposal?.kind === 'perp_close'
                        ? `Perp position closed! Signature: ${result.signature}`
                        : `Transaction confirmed. Signature: ${result.signature}`),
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
    closePredictionFromCard,
    claimPredictionFromCard,
    closePerpFromCard,
    claimStudioFeesFromCard,
    createLimitOrderFromCard,
    cancelLimitOrderFromCard,
    createDcaOrderFromCard,
    cancelDcaOrderFromCard,
    connectTriggerSession,
    enterYieldFromCard,
    exitYieldFromCard,
    manageYieldFromCard,
    approvePendingTx,
    dismissTxApproval,
  };
}
