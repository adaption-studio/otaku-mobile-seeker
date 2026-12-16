import { memo, useDeferredValue, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';
import type { AttachedToken, ToolCallItem } from '../domain/chatTypes';
import type { OtakuCard } from '../domain/structuredOutputSchema';
import { ChatCardRenderer } from './cards/ChatCardRenderer';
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
}: {
  readonly card: OtakuCard;
  readonly onSelectToken?: (token: AttachedToken) => void;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(6);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 200 });
    translateY.value = withTiming(0, { duration: 200 });
  }, [opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <ChatCardRenderer card={card} onSelectToken={onSelectToken} />
    </Animated.View>
  );
});

interface ChatAssistantMessageProps {
  content: string;
  card?: OtakuCard;
  tools?: ToolCallItem[];
  tasksCount?: string;
  duration?: string;
  showMetadata?: boolean;
  isStreaming?: boolean;
  onSelectToken?: (token: AttachedToken) => void;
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
      return 'Preparing token launch preview…';
    case 'previewLimitOrder':
      return 'Preparing limit order preview…';
    case 'previewDcaSchedule':
      return 'Preparing DCA schedule preview…';
    case 'agentMemory':
      return 'Updating memory…';
    default:
      return 'Thinking…';
  }
}

export const ChatAssistantMessage = memo(function ChatAssistantMessage({
  content,
  card,
  tools,
  duration,
  showMetadata = true,
  isStreaming = false,
  onSelectToken,
}: ChatAssistantMessageProps) {
  const deferredContent = useDeferredValue(content);
  const renderedContent = isStreaming ? deferredContent : content;
  const hasVisibleCard = card !== undefined && card.type !== 'conversation';

  return (
    <View style={styles.container}>
      {hasVisibleCard ? (
        <SmoothCardWrapper card={card} onSelectToken={onSelectToken} />
      ) : null}

      {renderedContent.length > 0 ? <MarkdownRenderer content={renderedContent} /> : null}

      {isStreaming && !renderedContent ? (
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
