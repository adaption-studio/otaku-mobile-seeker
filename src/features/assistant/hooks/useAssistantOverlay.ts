import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { streamAssistantChatReply } from '@/services/assistant/assistantChatStream';
import { inferCardLoadingFromToolName } from '@/features/chat/components/cards/ChatCardSkeleton';
import type {
  DcaScheduleCardData,
  LimitOrderCardData,
  TokenLaunchSubmitDraft,
} from '@/features/chat/components/cards/SocialAndOrderCards';
import type { TokenCleanupSubmitSelection } from '@/features/chat/components/cards/TokenCleanupChatCard';
import type {
  DcaOrdersListItemData,
  LimitOrdersListItemData,
  PerpPositionCardItem,
  PredictionPositionCardItem,
  StudioFeesCardData,
} from '@/features/chat/components/cards/PositionAndFeeCards';
import type {
  EnterYieldSubmitInput,
  ExitYieldSubmitInput,
  ManageYieldSubmitInput,
} from '@/features/chat/components/cards/YieldCards';
import {
  buildYieldProposalBroadcaster,
  getYieldConfirmationNotice,
  prepareEnterYield,
  prepareExitYield,
  prepareManageYield,
} from '@/services/yield/yieldApi';
import type { CardLoadingState, OtakuCard } from '@/features/chat/domain/structuredOutputSchema';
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
import {
  VoiceAssistantService,
  type AssistantAttachment,
  type AssistantEventPayload,
  type AssistantQueryPayload,
} from '@/services/assistant/voiceAssistant';
import {
  VoiceAgentClient,
  type VoiceServerEvent,
  type VoiceToolStructured,
} from '@/services/assistant/voiceAgentClient';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';
import { signingEnclave, SigningEnclaveError } from '@/services/tx-enclave/signingEnclave';
import {
  assistantTxProposalSchema,
  type AssistantTxProposal,
  type DecodedTransactionSummary,
} from '@/services/tx-firewall/txFirewallTypes';
import { walletAccountService } from '@/services/wallet/walletAccountService';

const SAFE_BASE58_MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/u;

function buildCardFromVoiceToolResult(
  toolName: string,
  structured: VoiceToolStructured,
): OtakuCard | undefined {
  if ('card' in structured) {
    return structured.card;
  }

  if ('tokens' in structured && (toolName === 'getMarketData' || toolName === 'searchTokens')) {
    if (structured.tokens.length === 0) {
      return undefined;
    }

    const cat = structured.category ?? (toolName === 'searchTokens' ? 'search' : 'trending');

    const title =
      cat === 'gainers'
        ? 'Top Solana Gainers'
        : cat === 'volume'
          ? 'Top Solana Volume'
          : cat === 'search'
            ? 'Matching Solana Tokens'
            : 'Trending Solana Tokens';

    return {
      type: 'token_list',
      title,
      category: cat,
      tokens: structured.tokens.slice(0, 6).map((t) => ({
        name: t.name,
        ticker: t.symbol,
        mintAddress: t.address,
        logoUrl: t.iconUrl ?? null,
        priceUsd: t.price ?? null,
        priceChange24h: t.priceChange ?? null,
        marketCapUsd: t.marketCap ?? null,
        volume24hUsd: t.volume ?? null,
        isVerified: null,
      })),
    };
  }

  if ('token' in structured && toolName === 'getTokenDetails') {
    const tk = structured.token;

    return {
      type: 'token_overview',
      name: tk.name,
      ticker: tk.symbol,
      mintAddress: tk.address,
      logoUrl: tk.iconUrl ?? null,
      priceUsd: tk.price ?? null,
      priceChange24h: tk.priceChange ?? null,
      isVerified: null,
      securityLevel: null,
      securityLabel: null,
      alert: tk.alert ?? null,
      description: tk.description ?? null,
      aiReview: null,
      marketCapUsd: tk.marketCap ?? null,
      liquidityUsd: tk.liquidity ?? null,
      volume24hUsd: tk.volume ?? null,
      dexPaid: tk.dexPaid ?? null,
      insidersPct: tk.insiders ?? null,
      devHoldingsPct: tk.devHoldings ?? null,
      top10HoldersPct: tk.topHolders ?? null,
      holderCount: tk.holderCount ?? null,
      audit: tk.audit ?? null,
      websiteUrl: tk.websiteUrl ?? null,
      twitterUrl: tk.twitterUrl ?? null,
      telegramUrl: tk.telegramUrl ?? null,
      chartData: tk.chartData ?? null,
    };
  }

  if ('topHoldings' in structured && toolName === 'analyzeWallet') {
    const palette = ['#27C840', '#3B82F6', '#F59E0B', '#A855F7', '#EC4899'];
    const total = Math.max(0.0001, structured.totalBalance);

    const allocations = structured.topHoldings.slice(0, 5).map((h, idx) => {
      const valueUsd = h.valueUsd ?? h.value ?? 0;

      return {
        symbol: h.symbol,
        mintAddress: h.mint,
        percentage: Math.min(100, Math.max(0, (valueUsd / total) * 100)),
        valueUsd,
        color: palette[idx % palette.length] ?? '#3B82F6',
      };
    });

    return {
      type: 'portfolio_snapshot',
      totalValueUsd: structured.totalBalance,
      change24hPct: structured.totalChange24h ?? null,
      allocations,
      topMovers: [],
    };
  }

  if ('quote' in structured && toolName === 'quoteSwap') {
    const q = structured.quote;

    return {
      type: 'swap_preview',
      inputMint: q.inputMint,
      inputSymbol: q.inputMint.slice(0, 4),
      inputLogoUrl: null,
      inputAmount: String(q.inAmount),
      outputMint: q.outputMint,
      outputSymbol: q.outputMint.slice(0, 4),
      outputLogoUrl: null,
      estimatedOutputAmount: String(q.outAmount),
      rateLabel: null,
      slippageBps: q.slippageBps ?? 50,
      priceImpactPct: q.priceImpactPct ?? null,
      networkFeeLabel: 'On-device Biometric Approval',
      routeLabel: 'Jupiter Swap v2',
    };
  }

  return undefined;
}

export type VoiceModeStatus = 'idle' | 'listening' | 'thinking' | 'speaking';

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

function formatToolLabel(name: string): string {
  switch (name) {
    case 'searchTokens':
      return 'Searching Solana tokens…';
    case 'getMarketData':
      return 'Checking live market data…';
    case 'getTokenDetails':
      return 'Fetching token analytics…';
    case 'checkTokenSafety':
      return 'Running on-chain safety audit…';
    case 'analyzeWallet':
      return 'Inspecting wallet portfolio…';
    case 'getWalletTransactionHistory':
      return 'Reading recent transactions…';
    case 'resolveSolanaDomain':
      return 'Resolving .sol domain…';
    case 'getNftCollection':
      return 'Checking NFT floor price…';
    case 'getTransactionDetails':
      return 'Inspecting transaction receipt…';
    case 'searchConversationHistory':
      return 'Searching past chats…';
    case 'getTokenPnl':
      return 'Calculating wallet PnL…';
    case 'searchTokensByDex':
      return 'Scanning Solana DEX pools…';
    case 'getLatestCryptoNews':
      return 'Fetching latest crypto news…';
    case 'getSolanaKolPosts':
      return 'Fetching Solana KOL posts…';
    case 'searchTwitter':
      return 'Searching X posts…';
    case 'previewTokenLaunch':
      return 'Preparing token launch preview…';
    case 'previewLimitOrder':
      return 'Preparing limit order preview…';
    case 'previewDcaSchedule':
      return 'Preparing DCA schedule preview…';
    case 'scanWalletTokenAccounts':
      return 'Scanning token accounts & reclaimable SOL…';
    case 'prepareTokenCleanupTransaction':
      return 'Building unsigned SOL reclaim transaction…';
    case 'getMyPredictionPositions':
      return 'Loading your prediction positions…';
    case 'prepareClosePredictionPosition':
      return 'Preparing prediction position exit…';
    case 'prepareClaimPredictionWinnings':
      return 'Preparing prediction winnings claim…';
    case 'getMyPerpPositions':
      return 'Loading your perp positions…';
    case 'prepareClosePerpPosition':
      return 'Preparing perp close order…';
    case 'getStudioCreatorFees':
      return 'Checking Jupiter Studio creator fees…';
    case 'prepareClaimStudioFees':
      return 'Preparing Studio fee claim…';
    case 'getSolanaYields':
      return 'Fetching Solana staking & earn yields…';
    case 'getYieldValidators':
      return 'Loading Solana validators…';
    case 'getMyYieldPositions':
      return 'Scanning Solana staking & earn positions…';
    case 'prepareEnterYield':
      return 'Preparing Solana staking transaction…';
    case 'prepareExitYield':
      return 'Preparing unstake transaction…';
    case 'prepareManageYield':
      return 'Preparing yield action…';
    case 'analyzeAttachment':
      return 'Inspecting attachment…';
    case 'agentMemory':
      return 'Updating memory…';
    default:
      return 'Consulting Otaku tools…';
  }
}

async function ensureMicrophonePermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }

  try {
    const alreadyGranted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    );

    if (alreadyGranted) {
      return true;
    }

    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'Microphone Permission',
        message: 'Otaku needs microphone access for live speech-to-speech voice.',
        buttonPositive: 'Allow',
        buttonNegative: 'Cancel',
      },
    );

    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch (cause) {
    console.error('[useAssistantOverlay] Microphone permission request failed:', cause);

    return false;
  }
}

export function useAssistantOverlay() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceModeStatus>('idle');
  const voiceEnergy = useSharedValue(0.16);
  const voiceBass = useSharedValue(0.08);
  const voiceMid = useSharedValue(0.08);
  const voiceTreble = useSharedValue(0.05);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [activeToolLabel, setActiveToolLabel] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [userQuery, setUserQuery] = useState('');
  const [responseText, setResponseText] = useState('');
  const [responseCard, setResponseCard] = useState<OtakuCard | undefined>(undefined);
  const [cardLoading, setCardLoading] = useState<CardLoadingState | undefined>(undefined);
  const [isGenerating, setIsGenerating] = useState(false);

  const [isFirstTimeUser, setIsFirstTimeUser] = useState(
    () => !(nonSecretStorage.getBoolean(StorageKeys.assistantHasChatted) ?? false),
  );

  const [pendingAttachments, setPendingAttachments] = useState<AssistantAttachment[]>([]);
  const [sentAttachments, setSentAttachments] = useState<AssistantAttachment[]>([]);
  const [pendingTxProposal, setPendingTxProposal] = useState<AssistantTxProposal | null>(null);
  const [approvalSummary, setApprovalSummary] = useState<DecodedTransactionSummary | null>(null);
  const [isPreparingApproval, setIsPreparingApproval] = useState(false);
  const [isApprovingTx, setIsApprovingTx] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);

  const pendingAttachmentsRef = useRef<AssistantAttachment[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const chatIdRef = useRef<string | null>(null);
  const voiceClientRef = useRef<VoiceAgentClient | null>(null);
  const voiceAudioSubRef = useRef<(() => void) | null>(null);
  const isSpeakingRef = useRef(false);
  const isNativeVoiceRef = useRef(false);
  const autoReviewTxRef = useRef(false);
  const nativeVoiceTranscriptRef = useRef('');
  const nativeVoiceStatusRef = useRef<VoiceModeStatus>('idle');
  const nativeVoiceToolRef = useRef<string | null>(null);
  const nativeVoiceErrorRef = useRef<string | null>(null);
  const nativeVoiceCardJsonRef = useRef<string | null>(null);
  const cleanupProposalQueueRef = useRef<AssistantTxProposal[]>([]);

  const pushNativeVoiceState = useCallback((energy: number) => {
    if (!isNativeVoiceRef.current) {
      return;
    }

    void VoiceAssistantService.updateNativeVoiceState({
      status: nativeVoiceStatusRef.current,
      energy,
      transcript: nativeVoiceTranscriptRef.current,
      toolLabel: nativeVoiceToolRef.current,
      error: nativeVoiceErrorRef.current,
      cardJson: nativeVoiceCardJsonRef.current,
    });
  }, []);

  const markAssistantChatCompleted = useCallback(() => {
    nonSecretStorage.setBoolean(StorageKeys.assistantHasChatted, true);
    setIsFirstTimeUser(false);
  }, []);

  const teardownVoiceSession = useCallback(() => {
    voiceAudioSubRef.current?.();
    voiceAudioSubRef.current = null;
    voiceClientRef.current?.disconnect();
    voiceClientRef.current = null;
    isSpeakingRef.current = false;
    void VoiceAssistantService.stopVoiceCapture();
    void VoiceAssistantService.stopVoicePlayback();
    setIsVoiceMode(false);
    setVoiceStatus('idle');
    voiceEnergy.value = 0.16;
    voiceBass.value = 0.08;
    voiceMid.value = 0.08;
    voiceTreble.value = 0.05;
    setActiveToolLabel(null);
    setVoiceError(null);
  }, [voiceBass, voiceEnergy, voiceMid, voiceTreble]);

  const addPendingAttachment = useCallback(
    (attachment: AssistantAttachment) => {
      setPendingAttachments((prev) => {
        const next = [...prev, attachment];
        pendingAttachmentsRef.current = next;

        return next;
      });

      if (voiceClientRef.current !== null && isVoiceMode) {
        setVoiceStatus('thinking');
        voiceClientRef.current.sendAttachment({
          name: attachment.name,
          mediaType: attachment.mediaType,
          dataUrl: attachment.dataUrl,
        });
      }
    },
    [isVoiceMode],
  );

  const removePendingAttachment = useCallback((index: number) => {
    setPendingAttachments((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      pendingAttachmentsRef.current = next;

      return next;
    });
  }, []);

  const closeAssistant = useCallback(() => {
    teardownVoiceSession();
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    pendingAttachmentsRef.current = [];
    chatIdRef.current = null;
    setIsOpen(false);
    setIsMinimized(false);
    setUserQuery('');
    setResponseText('');
    setResponseCard(undefined);
    setCardLoading(undefined);
    setIsGenerating(false);
    setPendingAttachments([]);
    setSentAttachments([]);
    setPendingTxProposal(null);
    setApprovalSummary(null);
    setApprovalError(null);
    setIsPreparingApproval(false);
    setIsApprovingTx(false);
    cleanupProposalQueueRef.current = [];
    signingEnclave.clearPending();
  }, [teardownVoiceSession]);

  const toggleMinimize = useCallback(() => {
    setIsMinimized((prev) => !prev);
  }, []);

  const toggleSpeakerMute = useCallback(() => {
    setIsSpeakerMuted((prev) => {
      const next = !prev;
      void VoiceAssistantService.setVoiceMuted(next);

      return next;
    });
  }, []);

  const cancelGeneration = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setCardLoading(undefined);
    setIsGenerating(false);
    setResponseText((current) => {
      if (!current) {
        setUserQuery('');
      }

      return current;
    });
  }, []);

  const handleVoiceServerEvent = useCallback((event: VoiceServerEvent) => {
    switch (event.type) {
      case 'session.ready':
        chatIdRef.current = event.chatId;
        setVoiceStatus('listening');
        setActiveToolLabel(null);
        setVoiceError(null);
        nativeVoiceStatusRef.current = 'listening';
        nativeVoiceToolRef.current = null;
        nativeVoiceErrorRef.current = null;
        pushNativeVoiceState(0.24);

        return;

      case 'session.reconnecting':
        setVoiceError(null);
        setActiveToolLabel(`Reconnecting (${event.attempt}/${event.maxAttempts})…`);
        nativeVoiceToolRef.current = 'Reconnecting…';
        nativeVoiceErrorRef.current = null;
        pushNativeVoiceState(0.16);

        return;

      case 'speech.started':
        setVoiceStatus('listening');
        setResponseText('');
        setActiveToolLabel(null);
        setVoiceError(null);
        setCardLoading(undefined);

        if (isSpeakingRef.current) {
          isSpeakingRef.current = false;
          void VoiceAssistantService.stopVoicePlayback().then((playedMs) => {
            voiceClientRef.current?.interrupt(playedMs);
          });
        }

        return;

      case 'speech.stopped':
        setVoiceStatus('thinking');
        voiceEnergy.value = 0.55;

        return;

      case 'transcript.user':
        markAssistantChatCompleted();
        setUserQuery(event.text);

        if (event.text.trim().length > 0) {
          nativeVoiceTranscriptRef.current = `“${event.text.trim()}”`;
          pushNativeVoiceState(0.45);
        }

        return;

      case 'transcript.user.delta':
        if (event.text.length > 0) {
          setUserQuery(event.text);
          nativeVoiceTranscriptRef.current = `“${event.text.trim()}”`;
          pushNativeVoiceState(0.38);
        }

        return;

      case 'tool.start':
        setVoiceStatus('thinking');
        voiceEnergy.value = 0.58;
        setActiveToolLabel(formatToolLabel(event.name));
        setCardLoading(inferCardLoadingFromToolName(event.name));
        nativeVoiceStatusRef.current = 'thinking';
        nativeVoiceToolRef.current = formatToolLabel(event.name);
        pushNativeVoiceState(0.58);

        return;

      case 'card.loading':
        if (event.status === 'loading') {
          setCardLoading(inferCardLoadingFromToolName(event.toolName));
        } else {
          setCardLoading(undefined);
        }

        return;

      case 'tool.result': {
        setActiveToolLabel(null);
        setCardLoading(undefined);
        nativeVoiceToolRef.current = null;

        if (event.ok && event.structured !== undefined) {
          const derivedCard = buildCardFromVoiceToolResult(event.name, event.structured);

          if (derivedCard !== undefined) {
            setResponseCard(derivedCard);
            nativeVoiceCardJsonRef.current = JSON.stringify(derivedCard);
          }
        }

        pushNativeVoiceState(0.32);

        return;
      }

      case 'tx.proposal':
        if (event.proposal.yieldMeta && event.proposal.yieldMeta.stepIndex > 0) {
          cleanupProposalQueueRef.current = [...cleanupProposalQueueRef.current, event.proposal];
        } else {
          cleanupProposalQueueRef.current = [];
          setPendingTxProposal(event.proposal);
          setApprovalError(null);
        }

        if (isNativeVoiceRef.current) {
          void VoiceAssistantService.showNativeTxProposal(event.proposal.advisoryTitle ?? null);
        }

        return;

      case 'response.started':
        setResponseText('');
        setActiveToolLabel(null);
        nativeVoiceTranscriptRef.current = '';
        nativeVoiceToolRef.current = null;
        pushNativeVoiceState(0.45);

        return;

      case 'audio.delta':
        isSpeakingRef.current = true;
        setVoiceStatus('speaking');
        nativeVoiceStatusRef.current = 'speaking';
        void VoiceAssistantService.enqueueVoiceAudio(event.deltaBase64);

        return;

      case 'audio.done':
        isSpeakingRef.current = false;
        voiceEnergy.value = 0.25;
        pushNativeVoiceState(0.25);

        return;

      case 'transcript.agent.delta':
        setResponseText((prev) => `${prev}${event.delta}`);
        nativeVoiceTranscriptRef.current = `${nativeVoiceTranscriptRef.current}${event.delta}`;
        pushNativeVoiceState(0.72);

        return;

      case 'response.done':
        isSpeakingRef.current = false;
        setActiveToolLabel(null);
        setVoiceStatus('listening');
        voiceEnergy.value = 0.22;
        nativeVoiceStatusRef.current = 'listening';
        nativeVoiceToolRef.current = null;

        if (event.transcript.length > 0) {
          setResponseText(event.transcript);
          nativeVoiceTranscriptRef.current = event.transcript;
        }

        pushNativeVoiceState(0.22);

        return;

      case 'error':
        console.error('[useAssistantOverlay] Live voice error:', event.message, 'fatal=', event.fatal);
        setVoiceError(event.message);
        nativeVoiceErrorRef.current = event.message;
        pushNativeVoiceState(0.2);

        if (event.fatal) {
          teardownVoiceSession();
        }

        return;

      case 'session.closed':
        teardownVoiceSession();

        return;
    }
  }, [markAssistantChatCompleted, pushNativeVoiceState, teardownVoiceSession, voiceEnergy]);

  const startVoiceMode = useCallback(async () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setCardLoading(undefined);
    setIsGenerating(false);
    setVoiceError(null);
    setIsVoiceMode(true);
    setVoiceStatus('listening');
    voiceEnergy.value = 0.24;
    nativeVoiceStatusRef.current = 'listening';
    nativeVoiceErrorRef.current = null;
    pushNativeVoiceState(0.24);

    const hasMic = await ensureMicrophonePermission();

    if (!hasMic) {
      const msg = 'Microphone permission is required for live voice.';

      setVoiceError(msg);
      setIsVoiceMode(false);
      setVoiceStatus('idle');
      nativeVoiceErrorRef.current = msg;
      pushNativeVoiceState(0.2);

      return;
    }

    const client = new VoiceAgentClient();
    voiceClientRef.current = client;

    client.configure({
      chatId: chatIdRef.current ?? undefined,
      onEvent: handleVoiceServerEvent,
      onClose: () => {
        if (voiceClientRef.current === client) {
          teardownVoiceSession();
        }
      },
    });

    // Open socket eagerly so the server pre-warms Zoom Scribe before the first spoken word.
    void client.ensureConnected();

    await VoiceAssistantService.setVoiceMuted(isSpeakerMuted);

    voiceAudioSubRef.current?.();

    const unsubAudio = VoiceAssistantService.subscribeToVoiceAudio((chunk) => {
      if (voiceClientRef.current !== client) {
        return;
      }

      client.appendAudio(chunk.audioBase64);

      if (!isSpeakingRef.current) {
        const nextEnergy = Math.max(0.08, Math.min(1, chunk.level));

        voiceEnergy.value = nextEnergy;

        if (chunk.bass !== undefined) {
          voiceBass.value = Math.max(0.02, Math.min(1, chunk.bass));
        }

        if (chunk.mid !== undefined) {
          voiceMid.value = Math.max(0.02, Math.min(1, chunk.mid));
        }

        if (chunk.treble !== undefined) {
          voiceTreble.value = Math.max(0.02, Math.min(1, chunk.treble));
        }

        if (isNativeVoiceRef.current) {
          nativeVoiceStatusRef.current = 'listening';
          pushNativeVoiceState(nextEnergy);
        }
      }
    });

    // Continuous 3-band voice pattern metering (~31 Hz, runs even during silence & AI TTS
    // playback so FluidOrb smoothly tracks every syllable, vowel swell, and pause).
    const unsubMeter = VoiceAssistantService.subscribeToVoiceMeter((meter) => {
      if (voiceClientRef.current !== client) {
        return;
      }

      if (meter.isPlayback || !isSpeakingRef.current) {
        const nextEnergy = Math.max(0.06, Math.min(1, meter.level));

        voiceEnergy.value = nextEnergy;
        voiceBass.value = Math.max(0.02, Math.min(1, meter.bass));
        voiceMid.value = Math.max(0.02, Math.min(1, meter.mid));
        voiceTreble.value = Math.max(0.02, Math.min(1, meter.treble));
      }
    });

    const unsubVad = VoiceAssistantService.subscribeToVoiceVad((vadEvent) => {
      if (voiceClientRef.current !== client) {
        return;
      }

      if (vadEvent.type === 'speech_start') {
        setVoiceStatus('listening');
        setResponseText('');
        setUserQuery('');
        setActiveToolLabel(null);
        setVoiceError(null);
        setCardLoading(undefined);
        nativeVoiceStatusRef.current = 'listening';
        nativeVoiceTranscriptRef.current = '';
        nativeVoiceToolRef.current = null;
        nativeVoiceErrorRef.current = null;
        pushNativeVoiceState(0.42);

        if (isSpeakingRef.current) {
          isSpeakingRef.current = false;
          void VoiceAssistantService.stopVoicePlayback();
        }

        client.sendVadSpeechStart();

        return;
      }

      if (vadEvent.type === 'speech_end') {
        setVoiceStatus('thinking');
        voiceEnergy.value = 0.55;
        nativeVoiceStatusRef.current = 'thinking';
        pushNativeVoiceState(0.55);
        client.sendVadSpeechEnd();
      }
    });

    voiceAudioSubRef.current = () => {
      unsubAudio();
      unsubMeter();
      unsubVad();
    };

    const captureStarted = await VoiceAssistantService.startVoiceCapture();

    if (!captureStarted) {
      const msg = 'Live microphone capture requires a fresh Android build with NativeAssistant.';

      setVoiceError(msg);
      nativeVoiceErrorRef.current = msg;
      pushNativeVoiceState(0.2);
    }

    // Forward any attachments already selected before entering voice mode
    for (const att of pendingAttachmentsRef.current) {
      client.sendAttachment({
        name: att.name,
        mediaType: att.mediaType,
        dataUrl: att.dataUrl,
      });
    }
  }, [
    handleVoiceServerEvent,
    isSpeakerMuted,
    pushNativeVoiceState,
    teardownVoiceSession,
    voiceBass,
    voiceEnergy,
    voiceMid,
    voiceTreble,
  ]);

  const stopVoiceMode = useCallback(() => {
    teardownVoiceSession();
  }, [teardownVoiceSession]);

  /** Streams a real AI reply from /api/v1/chat and saves to PostgreSQL chat history. */
  const submitPrompt = useCallback(
    (promptText: string) => {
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
      setResponseText('');
      setResponseCard(undefined);
      setCardLoading(undefined);
      setIsGenerating(true);

      void streamAssistantChatReply({
        prompt: effectivePrompt,
        attachments: attachmentsSnapshot,
        existingChatId: chatIdRef.current,
        signal: controller.signal,
        onChatId: (nextId) => {
          chatIdRef.current = nextId;
        },
        onCardLoading: (loading) => {
          if (abortControllerRef.current === controller) {
            setCardLoading(loading.status === 'loading' ? loading : undefined);
          }
        },
        onTxProposal: (proposal) => {
          if (abortControllerRef.current === controller) {
            if (proposal.yieldMeta && proposal.yieldMeta.stepIndex > 0) {
              cleanupProposalQueueRef.current = [...cleanupProposalQueueRef.current, proposal];
            } else {
              cleanupProposalQueueRef.current = [];
              setPendingTxProposal(proposal);
              setApprovalError(null);
            }
          }
        },
        onUpdate: (text, _isFinal, card) => {
          if (abortControllerRef.current !== controller) {
            return;
          }

          setResponseText(text);

          if (card !== undefined) {
            setResponseCard(card);

            if (card.type !== 'conversation') {
              setCardLoading(undefined);
            }
          }
        },
      })
        .catch((cause) => {
          if (abortControllerRef.current === controller) {
            console.warn('[useAssistantOverlay] Chat stream failed:', cause);
            setResponseText('Could not reach Otaku AI. Please check your connection and try again.');
          }
        })
        .finally(() => {
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
            setCardLoading(undefined);
            setIsGenerating(false);
          }
        });
    },
    [markAssistantChatCompleted],
  );

  /** Handles a query from the NATIVE system overlay: streams real AI reply & saves to chat history. */
  const runNativeQuery = useCallback(
    async (payload: AssistantQueryPayload) => {
      markAssistantChatCompleted();
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      await VoiceAssistantService.setAssistantThinking(true);

      try {
        await streamAssistantChatReply({
          prompt: payload.query,
          attachments: payload.attachments,
          existingChatId: chatIdRef.current,
          signal: controller.signal,
          onChatId: (nextId) => {
            chatIdRef.current = nextId;
          },
          onTxProposal: (proposal) => {
            if (abortControllerRef.current === controller) {
              setPendingTxProposal(proposal);
              setApprovalError(null);
              void VoiceAssistantService.showNativeTxProposal(proposal.advisoryTitle ?? null);
            }
          },
          onUpdate: (text, isFinal, card) => {
            if (abortControllerRef.current !== controller) {
              return;
            }

            const cardJson =
              card !== undefined && card.type !== 'conversation' ? JSON.stringify(card) : null;

            void VoiceAssistantService.updateAssistantResponse(text, isFinal, cardJson);
          },
        });
      } catch (cause) {
        console.warn('[useAssistantOverlay] Native query failed:', cause);
        void VoiceAssistantService.updateAssistantResponse(
          'Could not reach Otaku AI right now. Please try again.',
          true,
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          await VoiceAssistantService.setAssistantThinking(false);
        }
      }
    },
    [markAssistantChatCompleted],
  );

  const openAssistant = useCallback(
    (initialPrompt?: string) => {
      setIsOpen(true);
      setIsMinimized(false);

      if (initialPrompt !== undefined && initialPrompt.trim().length > 0) {
        submitPrompt(initialPrompt);
      }
    },
    [submitPrompt],
  );

  useEffect(() => {
    // If the user tapped "Review & Approve" inside the standalone native overlay while
    // MainActivity was closed, hydrate the sealed tx proposal right on cold start.
    void VoiceAssistantService.consumePendingNativeTxProposal().then((rawJson) => {
      if (!rawJson) {
        return;
      }

      try {
        const parsed = assistantTxProposalSchema.safeParse(JSON.parse(rawJson));

        if (parsed.success) {
          autoReviewTxRef.current = true;
          setPendingTxProposal(parsed.data);
          setApprovalError(null);
          setIsOpen(true);
          setIsMinimized(false);
        }
      } catch (cause) {
        console.warn('[useAssistantOverlay] Ignored malformed cold-start native tx proposal:', cause);
      }
    });
  }, []);

  useEffect(() => {
    const unsubscribe = VoiceAssistantService.subscribe((event: AssistantEventPayload) => {
      if (event.triggerSource === 'native_voice_mode') {
        isNativeVoiceRef.current = true;
        nativeVoiceStatusRef.current = 'listening';
        nativeVoiceTranscriptRef.current = '';
        nativeVoiceToolRef.current = null;
        nativeVoiceErrorRef.current = null;
        nativeVoiceCardJsonRef.current = null;
        pushNativeVoiceState(0.24);
        void startVoiceMode();

        return;
      }

      if (event.triggerSource === 'native_voice_stop') {
        isNativeVoiceRef.current = false;
        nativeVoiceStatusRef.current = 'idle';
        nativeVoiceCardJsonRef.current = null;
        teardownVoiceSession();

        return;
      }

      if (event.triggerSource === 'native_voice_mute') {
        setIsSpeakerMuted(true);
        void VoiceAssistantService.setVoiceMuted(true);

        return;
      }

      if (event.triggerSource === 'native_voice_unmute') {
        setIsSpeakerMuted(false);
        void VoiceAssistantService.setVoiceMuted(false);

        return;
      }

      if (event.triggerSource === 'native_review_tx') {
        isNativeVoiceRef.current = false;
        autoReviewTxRef.current = true;
        setIsOpen(true);
        setIsMinimized(false);

        void VoiceAssistantService.consumePendingNativeTxProposal().then((rawJson) => {
          if (!rawJson) {
            return;
          }

          try {
            const parsed = assistantTxProposalSchema.safeParse(JSON.parse(rawJson));

            if (parsed.success) {
              setPendingTxProposal(parsed.data);
              setApprovalError(null);
            }
          } catch (cause) {
            console.warn('[useAssistantOverlay] Ignored malformed native tx proposal:', cause);
          }
        });

        return;
      }

      if (event.triggerSource === 'native_open_route') {
        isNativeVoiceRef.current = false;
        teardownVoiceSession();
        setIsOpen(false);
        const routeSpec = (event.initialPrompt ?? '').trim();

        if (routeSpec === 'portfolio') {
          router.push('/(app)/(tabs)/portfolio');
        } else if (routeSpec.startsWith('token:')) {
          const mint = routeSpec.slice('token:'.length).trim();

          if (SAFE_BASE58_MINT_RE.test(mint)) {
            router.push(`/(app)/token/${mint}`);
          }
        }

        return;
      }

      if (event.triggerSource === 'in_app' || event.triggerSource === 'voice_mode') {
        openAssistant(event.initialPrompt);

        if (event.triggerSource === 'voice_mode') {
          void startVoiceMode();
        }
      }
    });

    const unsubscribeQuery = VoiceAssistantService.subscribeToQuery((payload) => {
      void runNativeQuery(payload);
    });

    const unsubscribeCancel = VoiceAssistantService.subscribeToCancel(() => {
      isNativeVoiceRef.current = false;
      teardownVoiceSession();
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      void VoiceAssistantService.setAssistantThinking(false);
    });

    return () => {
      unsubscribe();
      unsubscribeQuery();
      unsubscribeCancel();
      teardownVoiceSession();
    };
  }, [openAssistant, pushNativeVoiceState, runNativeQuery, startVoiceMode, teardownVoiceSession]);

  const reviewPendingProposal = useCallback(async () => {
    if (pendingTxProposal === null || isPreparingApproval) {
      return;
    }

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
    } catch (cause: unknown) {
      const msg =
        cause instanceof SigningEnclaveError
          ? cause.message
          : 'Transaction failed local security verification.';

      setApprovalError(msg);
      setResponseText(`Blocked by security firewall: ${msg}`);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [pendingTxProposal, isPreparingApproval]);

  useEffect(() => {
    if (autoReviewTxRef.current && isOpen && pendingTxProposal !== null && approvalSummary === null && !isPreparingApproval) {
      autoReviewTxRef.current = false;
      void reviewPendingProposal();
    }
  }, [isOpen, pendingTxProposal, approvalSummary, isPreparingApproval, reviewPendingProposal]);

  const launchTokenFromCard = useCallback(
    async (draft: TokenLaunchSubmitDraft) => {
      if (isPreparingApproval) {
        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        setApprovalError('No active wallet account found.');

        return;
      }

      setIsPreparingApproval(true);
      setApprovalError(null);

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

        setResponseCard(prepared.card);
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
              : 'Unable to prepare Jupiter Studio launch transaction.';

        setApprovalError(msg);
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval],
  );

  const prepareCleanupFromCard = useCallback(
    async (selection: TokenCleanupSubmitSelection) => {
      if (isPreparingApproval) {
        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        setApprovalError('No active wallet account found.');

        return;
      }

      setIsPreparingApproval(true);
      setApprovalError(null);

      try {
        const prepared = await prepareTokenCleanup({
          mode: selection.mode,
          tokenAccounts: selection.tokenAccounts,
        });

        const firstProposal = prepared.proposals[0];

        if (!firstProposal) {
          setApprovalError('No eligible token cleanup transaction batch was produced.');

          return;
        }

        cleanupProposalQueueRef.current = prepared.proposals.slice(1);
        setResponseCard(prepared.card);
        setPendingTxProposal(firstProposal);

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
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval],
  );

  const closePredictionFromCard = useCallback(
    async (item: PredictionPositionCardItem) => {
      if (isPreparingApproval) {
        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        setApprovalError('No active wallet account found.');

        return;
      }

      setIsPreparingApproval(true);
      setApprovalError(null);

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
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval],
  );

  const claimPredictionFromCard = useCallback(
    async (item: PredictionPositionCardItem) => {
      if (isPreparingApproval) {
        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        setApprovalError('No active wallet account found.');

        return;
      }

      setIsPreparingApproval(true);
      setApprovalError(null);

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
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval],
  );

  const closePerpFromCard = useCallback(
    async (item: PerpPositionCardItem) => {
      if (isPreparingApproval) {
        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        setApprovalError('No active wallet account found.');

        return;
      }

      setIsPreparingApproval(true);
      setApprovalError(null);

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
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval],
  );

  const claimStudioFeesFromCard = useCallback(
    async (card: StudioFeesCardData) => {
      if (isPreparingApproval) {
        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        setApprovalError('No active wallet account found.');

        return;
      }

      setIsPreparingApproval(true);
      setApprovalError(null);

      try {
        const prepared = await prepareClaimStudioCreatorFees({
          mint: card.mintAddress ?? undefined,
          poolAddress: card.poolAddress,
          quoteSymbol: card.quoteSymbol === 'SOL' ? 'SOL' : 'USDC',
        });

        setResponseCard(prepared.card);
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
              : 'Unable to prepare Studio fee claim transaction.';

        setApprovalError(msg);
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval],
  );

  const createLimitOrderFromCard = useCallback(
    async (card: LimitOrderCardData) => {
      if (isPreparingApproval) {
        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        const msg = 'No active wallet account found.';

        setApprovalError(msg);
        setResponseText(msg);

        return;
      }

      setIsPreparingApproval(true);
      setApprovalError(null);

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

        setResponseCard(prepared.card);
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
              : 'Unable to prepare Jupiter Trigger limit order.';

        setApprovalError(msg);
        setResponseText(msg);
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval],
  );

  const cancelLimitOrderFromCard = useCallback(
    async (item: LimitOrdersListItemData) => {
      if (isPreparingApproval) {
        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        const msg = 'No active wallet account found.';

        setApprovalError(msg);
        setResponseText(msg);

        return;
      }

      setIsPreparingApproval(true);
      setApprovalError(null);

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
        setResponseText(msg);
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval],
  );

  const createDcaOrderFromCard = useCallback(
    async (card: DcaScheduleCardData) => {
      if (isPreparingApproval) {
        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        const msg = 'No active wallet account found.';

        setApprovalError(msg);
        setResponseText(msg);

        return;
      }

      setIsPreparingApproval(true);
      setApprovalError(null);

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

        setResponseCard(prepared.card);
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
              : 'Unable to prepare Jupiter Trigger DCA schedule.';

        setApprovalError(msg);
        setResponseText(msg);
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval],
  );

  const cancelDcaOrderFromCard = useCallback(
    async (item: DcaOrdersListItemData) => {
      if (isPreparingApproval) {
        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        const msg = 'No active wallet account found.';

        setApprovalError(msg);
        setResponseText(msg);

        return;
      }

      setIsPreparingApproval(true);
      setApprovalError(null);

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
        setResponseText(msg);
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval],
  );

  const connectTriggerSession = useCallback(async () => {
    if (isPreparingApproval) {
      return;
    }

    setIsPreparingApproval(true);
    setApprovalError(null);

    try {
      await ensureTriggerSession();

      if (responseCard?.type === 'dca_orders_list') {
        const dcaCard = await listTriggerDcaOrders({ state: 'active' });

        setResponseCard(dcaCard);
      } else {
        const limitCard = await listTriggerLimitOrders({ state: 'active' });

        setResponseCard(limitCard);
      }

      setResponseText('Jupiter Trigger V2 authorized & live orders loaded.');
    } catch (cause) {
      const msg =
        cause instanceof SigningEnclaveError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : 'Unable to authorize Jupiter Trigger V2 session.';

      setApprovalError(msg);
      setResponseText(msg);
    } finally {
      setIsPreparingApproval(false);
    }
  }, [isPreparingApproval, responseCard?.type]);

  const queueYieldProposals = useCallback(
    async (proposals: AssistantTxProposal[], fallbackMsg: string) => {
      const firstProposal = proposals[0];

      if (!firstProposal) {
        setResponseText(fallbackMsg);

        return;
      }

      const activeAddress = walletAccountService.getActiveAddress();

      if (!activeAddress) {
        const msg = 'No active wallet account found.';

        setApprovalError(msg);
        setResponseText(msg);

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
        setResponseText(msg);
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
        setResponseText(msg);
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

      try {
        const proposals = await prepareManageYield(input);
        await queueYieldProposals(proposals, 'No unsigned yield action transaction was produced.');
      } catch (cause) {
        const msg =
          cause instanceof SigningEnclaveError
            ? cause.message
            : cause instanceof Error
              ? cause.message
              : 'Unable to prepare yield action transaction.';

        setApprovalError(msg);
        setResponseText(msg);
      } finally {
        setIsPreparingApproval(false);
      }
    },
    [isPreparingApproval, queueYieldProposals],
  );

  const approvePendingTx = useCallback(
    async (pinOverride?: string) => {
      if (approvalSummary === null || isApprovingTx) {
        return;
      }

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
          setResponseText(
            `Batch confirmed (${result.signature.slice(0, 8)}…).\nTap Review & Approve for the next batch.`,
          );
        } else {
          setPendingTxProposal(null);
          const triggerNotice = getTriggerConfirmationNotice(currentProposal, result.signature);

          const yieldNotice = currentProposal
            ? getYieldConfirmationNotice(currentProposal, result.signature)
            : null;

          setResponseText(
            triggerNotice ??
              yieldNotice ??
              (isStudioLaunch
                ? `Token launched on Jupiter Studio!\nMint: ${result.signature}`
                : currentProposal?.kind === 'token_cleanup'
                  ? `SOL rent reclaimed!\nSignature: ${result.signature}`
                  : currentProposal?.kind === 'studio_claim_fee'
                    ? `Studio creator fees claimed!\nSignature: ${result.signature}`
                    : currentProposal?.kind === 'predict_claim'
                      ? `Prediction winnings claimed!\nSignature: ${result.signature}`
                      : currentProposal?.kind === 'predict_close'
                        ? `Prediction position closed!\nSignature: ${result.signature}`
                        : currentProposal?.kind === 'perp_close'
                          ? `Perp position closed!\nSignature: ${result.signature}`
                          : `Transaction confirmed.\nSignature: ${result.signature}`),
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
    },
    [approvalSummary, isApprovingTx, pendingTxProposal],
  );

  const dismissTxApproval = useCallback(() => {
    signingEnclave.clearPending();
    setApprovalSummary(null);
    setApprovalError(null);
  }, []);

  return {
    isOpen,
    isMinimized,
    isVoiceMode,
    voiceStatus,
    voiceEnergy,
    voiceBass,
    voiceMid,
    voiceTreble,
    isSpeakerMuted,
    activeToolLabel,
    voiceError,
    userQuery,
    responseText,
    responseCard,
    cardLoading,
    isGenerating,
    isFirstTimeUser,
    pendingAttachments,
    sentAttachments,
    pendingTxProposal,
    approvalSummary,
    isPreparingApproval,
    isApprovingTx,
    approvalError,
    addPendingAttachment,
    removePendingAttachment,
    openAssistant,
    closeAssistant,
    cancelGeneration,
    toggleMinimize,
    toggleSpeakerMute,
    startVoiceMode,
    stopVoiceMode,
    submitPrompt,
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
    reviewPendingProposal,
    approvePendingTx,
    dismissTxApproval,
  };
}
