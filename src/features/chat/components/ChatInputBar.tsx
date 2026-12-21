import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { Spacing } from '@/design/foundations/spacing';
import {
  captureChatCameraImage,
  ChatAttachmentError,
  pickChatDocument,
  pickChatImage,
  pickChatVideo,
} from '@/services/chat/chatAttachments';
import { useTranslation } from '@/shared/hooks/useTranslation';
import type { AttachedMedia, AttachedToken } from '../domain/chatTypes';
import { ChatAttachedMediaCard } from './ChatAttachedMediaCard';
import { ChatAttachedTokenCard } from './ChatAttachedTokenCard';
import { ChatAttachmentMenu, type ChatAttachmentAction } from './ChatAttachmentMenu';

const ADD_ICON = require('@/assets/chatbot-screen/Add.svg');

const SEND_ICON = require('@/assets/chatbot-screen/Arrow-Cursor-2--Streamline-Flex.svg');

interface ChatInputBarProps {
  onSend: (text: string, media?: AttachedMedia, token?: AttachedToken) => void;
  attachedToken?: AttachedToken;
  onRemoveToken?: () => void;
  attachedMedia?: AttachedMedia;
  onRemoveMedia?: () => void;
  onAttachMedia?: (media: AttachedMedia) => void;
  disabled?: boolean;
  onStop?: () => void;
}

export const ChatInputBar = memo(function ChatInputBar({
  onSend,
  attachedToken,
  onRemoveToken,
  attachedMedia,
  onRemoveMedia,
  onAttachMedia,
  disabled = false,
  onStop,
}: ChatInputBarProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAttaching, setIsAttaching] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string>();

  // Skip animation on initial render (`0` at mount); smoothly interruptible on toggle.
  const menuProgress = useSharedValue(0);

  useEffect(() => {
    menuProgress.value = withSpring(isMenuOpen ? 1 : 0, {
      damping: 22,
      stiffness: 280,
      mass: 0.6,
    });
  }, [isMenuOpen, menuProgress]);

  useEffect(() => {
    if (disabled && isMenuOpen) {
      setIsMenuOpen(false);
    }
  }, [disabled, isMenuOpen]);

  const addIconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(menuProgress.value, [0, 1], [0, 45])}deg` }],
  }));

  const handleToggleMenu = useCallback(() => {
    if (disabled || isAttaching) return;
    setAttachmentError(undefined);
    setIsMenuOpen((prev) => !prev);
  }, [disabled, isAttaching]);

  const handleCloseMenu = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

  const handleSelectAttachment = useCallback(
    async (action: ChatAttachmentAction) => {
      setIsMenuOpen(false);
      setAttachmentError(undefined);
      setIsAttaching(true);

      try {
        let media: AttachedMedia | undefined;

        if (action === 'camera') {
          media = await captureChatCameraImage();
        } else if (action === 'photos') {
          media = await pickChatImage();
        } else if (action === 'video') {
          media = await pickChatVideo();
        } else {
          media = await pickChatDocument();
        }

        if (media) {
          onAttachMedia?.(media);
        }
      } catch (err: unknown) {
        if (err instanceof ChatAttachmentError) {
          setAttachmentError(err.message);
        } else {
          console.warn(
            '[ChatInputBar] Attachment picker error:',
            err instanceof Error ? err.message : String(err),
          );
          setAttachmentError(t('chatUi.imageAttachError'));
        }
      } finally {
        setIsAttaching(false);
      }
    },
    [onAttachMedia, t],
  );

  const handleSend = useCallback(() => {
    if (disabled || isAttaching) return;
    const trimmed = text.trim();

    if (!trimmed && !attachedMedia && !attachedToken) return;

    setIsMenuOpen(false);
    onSend(trimmed, attachedMedia, attachedToken);
    setText('');
    Keyboard.dismiss();
  }, [text, attachedMedia, attachedToken, onSend, disabled, isAttaching]);

  const canSend = Boolean(text.trim() || attachedMedia || attachedToken) && !disabled && !isAttaching;

  return (
    <View style={styles.outerWrapper}>
      <ChatAttachmentMenu
        visible={isMenuOpen}
        onSelect={(action) => {
          void handleSelectAttachment(action);
        }}
        onClose={handleCloseMenu}
      />

      <View style={styles.container}>
        {attachmentError ? (
          <View style={styles.errorBanner}>
            <AppText color="danger" variant="caption">
              {attachmentError}
            </AppText>
          </View>
        ) : null}

        {/* Attached Token Pill (Figma node 457:649) */}
        {attachedToken && onRemoveToken ? (
          <ChatAttachedTokenCard token={attachedToken} onDismiss={onRemoveToken} />
        ) : null}

        {/* Attached Media / Video / Document Pill */}
        {attachedMedia && onRemoveMedia ? (
          <ChatAttachedMediaCard media={attachedMedia} onDismiss={onRemoveMedia} />
        ) : null}

        {/* Text Input (Figma node 457:640) */}
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          onFocus={handleCloseMenu}
          placeholder={t('chatUi.placeholder')}
          placeholderTextColor="rgba(255, 255, 255, 0.4)"
          multiline={true}
          numberOfLines={2}
          maxLength={1000}
          editable={!disabled}
        />

        {/* Bottom Action Row */}
        <View style={styles.bottomRow}>
          {/* Add Attachment Menu Trigger (40x40 visible + 4px hitSlop = 48x48 touch area) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isMenuOpen ? 'Close attachment menu' : 'Add photo, video, camera, or document'}
            accessibilityState={{ expanded: isMenuOpen }}
            hitSlop={4}
            onPress={handleToggleMenu}
            disabled={disabled || isAttaching}
            style={({ pressed }) => [
              styles.addButton,
              isMenuOpen && styles.addButtonActive,
              pressed && styles.pressedScale,
            ]}
          >
            {isAttaching ? (
              <ActivityIndicator size="small" color="rgba(255, 255, 255, 0.75)" />
            ) : (
              <Animated.View style={addIconAnimatedStyle}>
                <Image source={ADD_ICON} style={styles.addIcon} contentFit="contain" />
              </Animated.View>
            )}
          </Pressable>

          {/* Send / Stop Action (40x40 visible + 4px hitSlop = 48x48 touch area) */}
          {onStop ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chatUi.stop')}
              hitSlop={4}
              onPress={onStop}
              style={({ pressed }) => [styles.stopButton, pressed && styles.pressedScale]}
            >
              <AppText variant="label">{t('chatUi.stop')}</AppText>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              hitSlop={4}
              onPress={handleSend}
              disabled={!canSend}
              style={({ pressed }) => [
                styles.sendButton,
                !canSend && styles.sendDisabled,
                pressed && canSend && styles.pressedScale,
              ]}
            >
              <Image source={SEND_ICON} style={styles.sendIcon} contentFit="contain" />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outerWrapper: {
    position: 'relative',
    marginHorizontal: 12,
    zIndex: 25,
  },
  // Outer composer radius 24 -> inner media card radius 16 (24 - 8 concentric step)
  container: {
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
  },
  errorBanner: {
    marginBottom: 8,
  },
  input: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 19,
    minHeight: 24,
    maxHeight: 68,
    paddingTop: 2,
    paddingBottom: 4,
    paddingHorizontal: 2,
    textAlignVertical: 'top',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  addIcon: {
    width: 18,
    height: 18,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FF4245',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopButton: {
    minHeight: 40,
    minWidth: Spacing.six,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    opacity: 0.45,
  },
  // Optical centering for asymmetric diagonal send cursor glyph
  sendIcon: {
    width: 20,
    height: 20,
    transform: [{ translateX: -0.5 }, { translateY: 0.5 }],
  },
  pressedScale: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
