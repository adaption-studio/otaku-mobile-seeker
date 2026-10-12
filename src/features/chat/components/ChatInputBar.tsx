import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { memo, useCallback, useState } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Fonts } from '@/design/foundations/fonts';
import type { AttachedMedia, AttachedToken } from '../domain/chatTypes';
import { ChatAttachedMediaCard } from './ChatAttachedMediaCard';
import { ChatAttachedTokenCard } from './ChatAttachedTokenCard';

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
}

export const ChatInputBar = memo(function ChatInputBar({
  onSend,
  attachedToken,
  onRemoveToken,
  attachedMedia,
  onRemoveMedia,
  onAttachMedia,
  disabled = false,
}: ChatInputBarProps) {
  const [text, setText] = useState('');

  const handlePickImage = useCallback(async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets.length > 0) {
        const asset = result.assets[0];
        const filename = asset.fileName ?? 'Image';
        onAttachMedia?.({
          uri: asset.uri,
          name: filename,
          type: asset.mimeType ?? 'image/jpeg',
          size: asset.fileSize,
        });
      }
    } catch (err: unknown) {
      console.warn(
        '[ChatInputBar] Image picker error:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }, [onAttachMedia]);

  const handleSend = useCallback(() => {
    const trimmed = text.trim();

    if (!trimmed && !attachedMedia && !attachedToken) return;

    onSend(trimmed, attachedMedia, attachedToken);
    setText('');
    Keyboard.dismiss();
  }, [text, attachedMedia, attachedToken, onSend]);

  return (
    <View style={styles.container}>
      {/* Attached Token Pill (Figma node 457:649) */}
      {attachedToken && onRemoveToken ? (
        <ChatAttachedTokenCard token={attachedToken} onDismiss={onRemoveToken} />
      ) : null}

      {/* Attached Media Pill (Figma node 457:678) */}
      {attachedMedia && onRemoveMedia ? (
        <ChatAttachedMediaCard media={attachedMedia} onDismiss={onRemoveMedia} />
      ) : null}

      {/* Text Input (Figma node 457:640) */}
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder="Ask Sensei anything..."
        placeholderTextColor="rgba(255, 255, 255, 0.4)"
        multiline={true}
        numberOfLines={2}
        maxLength={1000}
        editable={!disabled}
      />

      {/* Bottom Action Row */}
      <View style={styles.bottomRow}>
        {/* Add File / Image Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add file or image"
          onPress={handlePickImage}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
        >
          <Image source={ADD_ICON} style={styles.addIcon} contentFit="contain" />
        </Pressable>

        {/* Send Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send message"
          onPress={handleSend}
          disabled={disabled || (!text.trim() && !attachedMedia && !attachedToken)}
          style={({ pressed }) => [
            styles.sendButton,
            (!text.trim() && !attachedMedia && !attachedToken) && styles.sendDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Image source={SEND_ICON} style={styles.sendIcon} contentFit="contain" />
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    marginHorizontal: 12,
  },
  input: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 18,
    minHeight: 22,
    maxHeight: 46,
    paddingTop: 0,
    paddingBottom: 4,
    paddingHorizontal: 0,
    textAlignVertical: 'top',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  addButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addIcon: {
    width: 18,
    height: 18,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FF4245',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    opacity: 0.5,
  },
  sendIcon: {
    width: 20,
    height: 20,
  },
  pressed: {
    opacity: 0.7,
  },
});
