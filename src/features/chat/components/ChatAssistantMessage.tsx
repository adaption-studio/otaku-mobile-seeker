import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';
import type { AttachedToken, ToolCallItem } from '../domain/chatTypes';
import type { CardLoadingState, OtakuCard } from '../domain/structuredOutputSchema';
import { ChatCardRenderer } from './cards/ChatCardRenderer';
import { ChatCardSkeleton, inferCardLoadingFromToolName } from './cards/ChatCardSkeleton';
import type { TokenLaunchSubmitDraft } from './cards/SocialAndOrderCards';
import type { TokenCleanupSubmitSelection } from './cards/TokenCleanupChatCard';
import type {
  PerpPositionCardItem,
  PredictionPositionCardItem,
  StudioFeesCardData,
} from './cards/PositionAndFeeCards';
import { ChatToolMetadataRow } from './ChatToolMetadataRow';
import { MarkdownRenderer } from './MarkdownRenderer';

/**
 * UI-thread entrance without Reanimated layout animations (`entering`/`exiting`),
 * avoiding Android Fabric `SurfaceMountingManager.removeViewAt` crashes inside
 * recycled FlashList cells and unmounting modals.
 */
const SmoothCardWrapper = memo(function SmoothCardWrapper({
  card,
  onSelectToken,
  onLaunchToken,
  onReviewLaunch,
  onPrepareCleanup,
  onReviewCleanup,
  onClosePredictionPosition,
  onClaimPredictionPosition,
  onClosePerpPosition,
  onClaimStudioFees,
  onReviewPendingProposal,
}: {
  readonly card: OtakuCard;
  readonly onSelectToken?: (token: AttachedToken) => void;
  readonly onLaunchToken?: (draft: TokenLaunchSubmitDraft) => void;
  readonly onReviewLaunch?: () => void;
  readonly onPrepareCleanup?: (selection: TokenCleanupSubmitSelection) => void;
  readonly onReviewCleanup?: () => void;
  readonly onClosePredictionPosition?: (item: PredictionPositionCardItem) => void;
  readonly onClaimPredictionPosition?: (item: PredictionPositionCardItem) => void;
  readonly onClosePerpPosition?: (item: PerpPositionCardItem) => void;
  readonly onClaimStudioFees?: (card: StudioFeesCardData) => void;
  readonly onReviewPendingProposal?: () => void;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(6);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 180 });
    translateY.value = withTiming(0, { duration: 180 });
  }, [opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <ChatCardRenderer
        card={card}
        onSelectToken={onSelectToken}
        onLaunchToken={onLaunchToken}
        onReviewLaunch={onReviewLaunch}
        onPrepareCleanup={onPrepareCleanup}
        onReviewCleanup={onReviewCleanup}
        onClosePredictionPosition={onClosePredictionPosition}
        onClaimPredictionPosition={onClaimPredictionPosition}
        onClosePerpPosition={onClosePerpPosition}
        onClaimStudioFees={onClaimStudioFees}
        onReviewPendingProposal={onReviewPendingProposal}
      />
    </Animated.View>
  );
});

interface ChatAssistantMessageProps {
  content: string;
  card?: OtakuCard;
  cardLoading?: CardLoadingState;
  tools?: ToolCallItem[];
  tasksCount?: string;
  duration?: string;
  showMetadata?: boolean;
  isStreaming?: boolean;
  onSelectToken?: (token: AttachedToken) => void;
  onLaunchToken?: (draft: TokenLaunchSubmitDraft) => void;
  onReviewLaunch?: () => void;
  onPrepareCleanup?: (selection: TokenCleanupSubmitSelection) => void;
  onReviewCleanup?: () => void;
  onClosePredictionPosition?: (item: PredictionPositionCardItem) => void;
  onClaimPredictionPosition?: (item: PredictionPositionCardItem) => void;
  onClosePerpPosition?: (item: PerpPositionCardItem) => void;
  onClaimStudioFees?: (card: StudioFeesCardData) => void;
  onReviewPendingProposal?: () => void;
}

function getToolProgressLabel(tools?: ToolCallItem[]): string {
  const activeTool = tools?.find((tool) => tool.status === 'calling') ?? tools?.[tools.length - 1];

  switch (activeTool?.toolName) {
    case 'searchTokens':
      return 'Searching Solana tokens…';
    case 'getMarketData':
      return 'Fetching live market data…';
    case 'getTokenDetails':
      return 'Analyzing token metrics…';
    case 'checkTokenSafety':
      return 'Running on-chain safety audit…';
    case 'analyzeWallet':
      return 'Inspecting wallet portfolio…';
    case 'getWalletTransactionHistory':
      return 'Reading recent transactions…';
    case 'resolveSolanaDomain':
      return 'Resolving .sol domain…';
    case 'getNftCollection':
      return 'Checking NFT collection stats…';
    case 'quoteSwap':
      return 'Fetching best Jupiter swap route…';
    case 'searchPredictionMarkets':
      return 'Checking live prediction odds…';
    case 'getPerpMarkets':
      return 'Reading Phoenix perp markets…';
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
    case 'prepareTokenLaunch':
      return 'Preparing Jupiter Studio token launch…';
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
      return 'Loading your Phoenix perp positions…';
    case 'prepareClosePerpPosition':
      return 'Preparing perp close transaction…';
    case 'getStudioCreatorFees':
      return 'Checking Jupiter Studio creator fees…';
    case 'prepareClaimStudioFees':
      return 'Preparing Studio creator fee claim…';
    case 'agentMemory':
      return 'Updating memory…';
    default:
      return 'Thinking…';
  }
}

export const ChatAssistantMessage = memo(function ChatAssistantMessage({
  content,
  card,
  cardLoading,
  tools,
  duration,
  showMetadata = true,
  isStreaming = false,
  onSelectToken,
  onLaunchToken,
  onReviewLaunch,
  onPrepareCleanup,
  onReviewCleanup,
  onClosePredictionPosition,
  onClaimPredictionPosition,
  onClosePerpPosition,
  onClaimStudioFees,
  onReviewPendingProposal,
}: ChatAssistantMessageProps) {
  const hasVisibleCard = card !== undefined && card.type !== 'conversation';
  const callingTool = tools?.find((tool) => tool.status === 'calling');
  const inferredLoading = callingTool ? inferCardLoadingFromToolName(callingTool.toolName) : undefined;

  const effectiveCardLoading =
    cardLoading?.status === 'loading' ? cardLoading : inferredLoading;

  return (
    <View style={styles.container}>
      {hasVisibleCard ? (
        <SmoothCardWrapper
          card={card}
          onSelectToken={onSelectToken}
          onLaunchToken={onLaunchToken}
          onReviewLaunch={onReviewLaunch}
          onPrepareCleanup={onPrepareCleanup}
          onReviewCleanup={onReviewCleanup}
          onClosePredictionPosition={onClosePredictionPosition}
          onClaimPredictionPosition={onClaimPredictionPosition}
          onClosePerpPosition={onClosePerpPosition}
          onClaimStudioFees={onClaimStudioFees}
          onReviewPendingProposal={onReviewPendingProposal}
        />
      ) : null}

      {!hasVisibleCard && isStreaming && effectiveCardLoading ? (
        <ChatCardSkeleton
          cardType={effectiveCardLoading.cardType}
          label={effectiveCardLoading.label}
        />
      ) : null}

      {content.length > 0 ? <MarkdownRenderer content={content} /> : null}

      {isStreaming && !content && !effectiveCardLoading ? (
        <AppText color="textSecondary">{getToolProgressLabel(tools)}</AppText>
      ) : null}

      {showMetadata && duration ? (
        <ChatToolMetadataRow duration={duration} />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: Spacing.three,
    marginVertical: Spacing.two,
    backgroundColor: 'transparent',
  },
});
