import { LegendList, type LegendListRef } from '@legendapp/list/react-native';
import { useRouter } from 'expo-router';
import { memo, useCallback, useMemo, useRef } from 'react';
import {
  KeyboardAvoidingView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { AppButton } from '@/design/components/AppButton';
import { AppListSkeleton } from '@/design/components/AppListSkeleton';
import { Spacing } from '@/design/foundations/spacing';
import { useTheme } from '@/design/hooks/useTheme';
import { ChatAssistantMessage } from '../components/ChatAssistantMessage';
import { ChatHeader } from '../components/ChatHeader';
import { ChatInputBar } from '../components/ChatInputBar';
import { ChatUserBubble } from '../components/ChatUserBubble';
import type { AttachedToken, ChatMessage } from '../domain/chatTypes';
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
  const listRef = useRef<LegendListRef>(null);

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
    attachedToken,
    removeAttachedToken,
    attachedMedia,
    setAttachedMedia,
    removeAttachedMedia,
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
    if (initialTitle) {
      return initialTitle;
    }

    if (attachedToken) {
      return attachedToken.symbol.startsWith('$')
        ? attachedToken.symbol
        : `$${attachedToken.symbol}`;
    }

    return 'Untitled Chat';
  }, [initialTitle, attachedToken]);

  const renderMessage = useCallback(({ item: message }: { item: ChatMessage }) => {
    if (message.role === 'system') return null;

    if (message.role === 'user') return <ChatUserBubble text={message.content} media={message.attachedMedia} />;

    return <ChatAssistantMessage
      content={message.content}
      tools={message.tools}
      tasksCount={message.tasksCount}
      duration={message.duration}
      isStreaming={message.isStreaming}
    />;
  }, []);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top, backgroundColor: theme.background }]}>
      {/* Header (Figma 445:977, 445:982, 445:979) */}
      <ChatHeader
        title={chatTitle}
        onPressBack={handleBack}
        onPressNewChat={handleNewChat}
      />

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        {/* Messages List on bare background */}
        <LegendList
          ref={listRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(message) => message.id}
          recycleItems={false}
          maintainScrollAtEnd
          maintainVisibleContentPosition
          style={styles.list}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={isLoadingHistory ? <View style={styles.status}><AppListSkeleton rows={3} /></View> : null}
          ListFooterComponent={
            <View style={styles.status}>
              {isGenerating && messages[messages.length - 1]?.role !== 'assistant'
                ? <AppText color="textSecondary">Thinking...</AppText> : null}
              {historyError ? <>
                <AppText color="textSecondary">{historyError}</AppText>
                <AppButton label="Retry loading" variant="secondary" onPress={() => { void retryHistory(); }} />
              </> : null}
              {error ? <>
                <AppText color="danger">{error}</AppText>
                {canRetryResponse ? <AppButton label="Retry response" variant="secondary" onPress={() => { void retryResponse(); }} /> : null}
              </> : null}
              {saveError ? <>
                <AppText color="textSecondary">{saveError}</AppText>
                <AppButton label="Retry saving" variant="secondary" onPress={() => { void retrySave(); }} />
              </> : null}
            </View>
          }
        />

        {/* Input Container (Figma 457:640, 457:649, 457:678) */}
        <View style={[styles.inputWrapper, { paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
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
        </View>
      </KeyboardAvoidingView>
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
});
