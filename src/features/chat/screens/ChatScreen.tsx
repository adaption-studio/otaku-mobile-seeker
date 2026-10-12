import { useRouter } from 'expo-router';
import { memo, useCallback, useMemo, useRef } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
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
  const scrollViewRef = useRef<ScrollView>(null);

  const {
    messages,
    isGenerating,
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
      sendMessage(text, attachedMedia, attachedToken);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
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

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top }]}>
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
        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => {
            scrollViewRef.current?.scrollToEnd({ animated: false });
          }}
        >
          {messages.map((message: ChatMessage) => {
            if (message.role === 'user') {
              return (
                <ChatUserBubble
                  key={message.id}
                  text={message.content}
                  media={message.attachedMedia}
                />
              );
            }

            return (
              <ChatAssistantMessage
                key={message.id}
                content={message.content}
                tools={message.tools}
                tasksCount={message.tasksCount}
                duration={message.duration}
              />
            );
          })}
        </ScrollView>

        {/* Input Container (Figma 457:640, 457:649, 457:678) */}
        <View style={[styles.inputWrapper, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <ChatInputBar
            onSend={handleSend}
            attachedToken={attachedToken}
            onRemoveToken={removeAttachedToken}
            attachedMedia={attachedMedia}
            onRemoveMedia={removeAttachedMedia}
            onAttachMedia={setAttachedMedia}
            disabled={isGenerating}
          />
        </View>
      </KeyboardAvoidingView>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: 12,
  },
  inputWrapper: {
    paddingTop: 4,
  },
});
