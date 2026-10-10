import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';

const BACK_ICON = require('@/assets/chatbot-screen/Icon Container.svg');

const EDIT_ICON = require('@/assets/chatbot-screen/Frame.svg');

interface ChatHeaderProps {
  title?: string;
  onPressBack: () => void;
  onPressNewChat: () => void;
}

export const ChatHeader = memo(function ChatHeader({
  title = 'Untitled Chat',
  onPressBack,
  onPressNewChat,
}: ChatHeaderProps) {
  return (
    <View style={styles.container}>
      {/* Back Button (Figma node 445:982) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onPressBack}
        style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
      >
        <Image source={BACK_ICON} style={styles.backImage} contentFit="contain" />
      </Pressable>

      {/* Title Capsule (Figma node 445:977) */}
      <View style={styles.titleCapsule}>
        <AppText numberOfLines={1} style={styles.titleText}>
          {title}
        </AppText>
      </View>

      {/* Edit / New Chat Button (Figma node 445:979) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New chat"
        onPress={onPressNewChat}
        style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
      >
        <View style={styles.iconCircle}>
          <Image source={EDIT_ICON} style={styles.editImage} contentFit="contain" />
        </View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    zIndex: 10,
  },
  roundButton: {
    width: 47,
    height: 47,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  backImage: {
    width: 47,
    height: 47,
  },
  iconCircle: {
    width: 47,
    height: 47,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editImage: {
    width: 24,
    height: 24,
  },
  titleCapsule: {
    height: 47,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 200,
  },
  titleText: {
    color: '#FFFFFF',
    fontFamily: Fonts.regular,
    fontSize: 18,
    lineHeight: 23,
  },
});
