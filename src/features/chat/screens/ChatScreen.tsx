import { Ionicons } from '@expo/vector-icons';
import { LegendList, type LegendListRef } from '@legendapp/list/react-native';
import { useRouter } from 'expo-router';
import { memo, useCallback, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardGestureArea } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AssistantTxApprovalModal } from '@/features/assistant/components/AssistantTxApprovalModal';
import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { AppButton } from '@/design/components/AppButton';
import { AppListSkeleton } from '@/design/components/AppListSkeleton';
import { Spacing } from '@/design/foundations/spacing';
import { useTheme } from '@/design/hooks/useTheme';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { ChatAssistantMessage } from '../components/ChatAssistantMessage';
import { ChatHeader } from '../components/ChatHeader';
import { ChatInputBar } from '../components/ChatInputBar';
import { ChatUserBubble } from '../components/ChatUserBubble';
import type { AttachedToken, ChatMessage } from '../domain/chatTypes';
import { useChatKeyboardAnimation } from '../hooks/useChatKeyboardAnimation';
import { useChatSession } from '../hooks/useChatSession';

interface ChatScreenProps {
  initialToken?: AttachedToken;
  initialTitle?: string;
  chatId?: string;
}

export const ChatScreen = memo(function ChatScreen({
  initialToken,
  initialTitle,
  chatId,
}: ChatScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { t } = useTranslation();
  const listRef = useRef<LegendListRef>(null);
  const { height: keyboardHeight } = useChatKeyboardAnimation();
  const minBottomInset = Math.max(insets.bottom, Spacing.three);

  const keyboardSpacerStyle = useAnimatedStyle(() => ({
    height: Math.max(Math.abs(keyboardHeight.value) + Spacing.two, minBottomInset),
  }));

  const {
    messages,
    isGenerating,
    isLoadingHistory,
    historyError,
    saveError,
    error,
    canRetryResponse,
    retryResponse,
    retryHistory,
    retrySave,
    stopResponse,
    sendMessage,
    resetChat,
    chatTitle: sessionTitle,
    attachedToken,
    setAttachedToken,
    removeAttachedToken,
    attachedMedia,
    setAttachedMedia,
    removeAttachedMedia,
    pendingTxProposal,
    approvalSummary,
    isPreparingApproval,
    isApprovingTx,
    approvalError,
    txConfirmationNotice,
    dismissConfirmationNotice,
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
  } = useChatSession(initialToken, chatId);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/ai');
    }
  }, [router]);

  const handleNewChat = useCallback(() => {
    resetChat();
  }, [resetChat]);

  const handleSend = useCallback(
    (text: string) => {
      void sendMessage(text, attachedMedia, attachedToken);
      listRef.current?.scrollToEnd({ animated: true });
    },
    [sendMessage, attachedMedia, attachedToken],
  );

  const chatTitle = useMemo(() => {
    if (sessionTitle) {
      return sessionTitle;
    }

    if (initialTitle) {
      return initialTitle;
    }

    if (attachedToken) {
      return attachedToken.symbol.startsWith('$')
        ? attachedToken.symbol
        : `$${attachedToken.symbol}`;
    }

    return t('chatScreen.untitledChat');
  }, [sessionTitle, initialTitle, attachedToken, t]);

  const renderMessage = useCallback(({ item: message }: { item: ChatMessage }) => {
    if (message.role === 'system') return null;

    if (message.role === 'user') return <ChatUserBubble text={message.content} media={message.attachedMedia} token={message.attachedToken} />;

    return <ChatAssistantMessage
      content={message.content}
      card={message.card}
      cardLoading={message.cardLoading}
      tools={message.tools}
      tasksCount={message.tasksCount}
      duration={message.duration}
      isStreaming={message.isStreaming}
      onSelectToken={setAttachedToken}
      onLaunchToken={(draft) => { void launchTokenFromCard(draft); }}
      onReviewLaunch={() => { void reviewPendingProposal(); }}
      onPrepareCleanup={(selection) => { void prepareCleanupFromCard(selection); }}
      onReviewCleanup={() => { void reviewPendingProposal(); }}
      onClosePredictionPosition={(item) => { void closePredictionFromCard(item); }}
      onClaimPredictionPosition={(item) => { void claimPredictionFromCard(item); }}
      onClosePerpPosition={(item) => { void closePerpFromCard(item); }}
      onClaimStudioFees={(feesCard) => { void claimStudioFeesFromCard(feesCard); }}
      onCreateLimitOrder={(limitCard) => { void createLimitOrderFromCard(limitCard); }}
      onCancelLimitOrder={(item) => { void cancelLimitOrderFromCard(item); }}
      onCreateDcaOrder={(dcaCard) => { void createDcaOrderFromCard(dcaCard); }}
      onCancelDcaOrder={(item) => { void cancelDcaOrderFromCard(item); }}
      onConnectTrigger={() => { void connectTriggerSession(); }}
      onEnterYield={(input) => { void enterYieldFromCard(input); }}
      onExitYield={(input) => { void exitYieldFromCard(input); }}
      onManageYield={(input) => { void manageYieldFromCard(input); }}
      onReviewPendingProposal={() => { void reviewPendingProposal(); }}
    />;
  }, [
    setAttachedToken,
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
  ]);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top, backgroundColor: theme.background }]}>
      {/* Header (Figma 445:977, 445:982, 445:979) */}
      <ChatHeader
        title={chatTitle}
        onPressBack={handleBack}
        onPressNewChat={handleNewChat}
      />

      <KeyboardGestureArea
        interpolator="ios"
        style={styles.keyboardContainer}
      >
        {/* Messages List on bare background with interactive keyboard dismiss */}
        <LegendList
          ref={listRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(message) => message.id}
          recycleItems={false}
          maintainScrollAtEnd
          maintainVisibleContentPosition
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={isLoadingHistory ? <View style={styles.status}><AppListSkeleton rows={3} /></View> : null}
          ListFooterComponent={
            <View style={styles.status}>
              {isGenerating && messages[messages.length - 1]?.role !== 'assistant'
                ? <AppText color="textSecondary">{t('chatScreen.thinking')}</AppText> : null}
              {historyError ? <>
                <AppText color="textSecondary">{historyError}</AppText>
                <AppButton label={t('chatScreen.retryLoading')} variant="secondary" onPress={() => { void retryHistory(); }} />
              </> : null}
              {error ? <>
                <AppText color="danger">{error}</AppText>
                {canRetryResponse ? <AppButton label={t('chatScreen.retryResponse')} variant="secondary" onPress={() => { void retryResponse(); }} /> : null}
              </> : null}
              {saveError ? <>
                <AppText color="textSecondary">{saveError}</AppText>
                <AppButton label={t('chatScreen.retrySaving')} variant="secondary" onPress={() => { void retrySave(); }} />
              </> : null}
            </View>
          }
        />

        {txConfirmationNotice ? (
          <Pressable
            accessibilityLabel="Dismiss transaction confirmation"
            accessibilityRole="button"
            onPress={dismissConfirmationNotice}
            style={styles.txProposalBanner}
          >
            <Ionicons color="#35E066" name="checkmark-circle" size={18} />
            <AppText style={styles.txProposalText} numberOfLines={2}>
              {txConfirmationNotice}
            </AppText>
            <Ionicons color="rgba(255, 255, 255, 0.7)" name="close" size={16} />
          </Pressable>
        ) : null}

        {pendingTxProposal !== null ? (
          <Pressable
            accessibilityLabel="Review transaction"
            accessibilityRole="button"
            disabled={isPreparingApproval}
            onPress={() => {
              void reviewPendingProposal();
            }}
            style={({ pressed }) => [
              styles.txProposalBanner,
              pressed && styles.txProposalBannerPressed,
            ]}
          >
            <Ionicons color="#35E066" name="shield-checkmark" size={18} />
            <AppText style={styles.txProposalText} numberOfLines={1}>
              {isPreparingApproval
                ? 'Verifying transaction on-chain…'
                : pendingTxProposal.advisoryTitle || 'Review & Approve Transaction'}
            </AppText>
            <Ionicons color="rgba(255, 255, 255, 0.7)" name="chevron-forward" size={16} />
          </Pressable>
        ) : null}

        {/* Input Container lifted smoothly via useChatKeyboardAnimation */}
        <View style={styles.inputWrapper}>
          <ChatInputBar
            onSend={handleSend}
            attachedToken={attachedToken}
            onRemoveToken={removeAttachedToken}
            attachedMedia={attachedMedia}
            onRemoveMedia={removeAttachedMedia}
            onAttachMedia={setAttachedMedia}
            disabled={isGenerating || isLoadingHistory || Boolean(historyError)}
            onStop={isGenerating ? () => { void stopResponse(); } : undefined}
          />
          <Animated.View style={keyboardSpacerStyle} />
        </View>
      </KeyboardGestureArea>

      <AssistantTxApprovalModal
        visible={approvalSummary !== null}
        summary={approvalSummary}
        isApproving={isApprovingTx}
        errorMessage={approvalError}
        onApprove={(pinOverride) => {
          void approvePendingTx(pinOverride);
        }}
        onDismiss={dismissTxApproval}
      />
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: Spacing.three,
  },
  inputWrapper: {
    paddingTop: Spacing.one,
  },
  status: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  txProposalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1D211F',
    borderWidth: 1,
    borderColor: 'rgba(53, 224, 102, 0.35)',
    borderRadius: 18,
    marginHorizontal: Spacing.three,
    marginBottom: Spacing.two,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  txProposalBannerPressed: {
    opacity: 0.85,
  },
  txProposalText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
