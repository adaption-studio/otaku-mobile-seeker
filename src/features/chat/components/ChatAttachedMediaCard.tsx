import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { AttachedMedia } from '../domain/chatTypes';

const CLOSE_ICON = require('@/assets/chatbot-screen/button_close.svg');

interface ChatAttachedMediaCardProps {
  media: AttachedMedia;
  onDismiss: () => void;
}

export const ChatAttachedMediaCard = memo(function ChatAttachedMediaCard({
  media,
  onDismiss,
}: ChatAttachedMediaCardProps) {
  return (
    <View style={styles.container}>
      <View style={styles.leftGroup}>
        {/* Media Thumbnail (Figma node 457:611) */}
        <Image
          source={{ uri: media.uri }}
          style={styles.thumbnail}
          contentFit="cover"
        />

        {/* Title and Media Label (Figma node 457:612) */}
        <View style={styles.textCol}>
          <AppText numberOfLines={1} style={styles.titleText}>
            {media.name ?? 'Image title'}
          </AppText>
          <AppText style={styles.subText}>Media</AppText>
        </View>
      </View>

      {/* Close Button (Figma node 457:615) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove image"
        onPress={onDismiss}
        style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
      >
        <Image source={CLOSE_ICON} style={styles.closeIcon} contentFit="contain" />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    height: 56,
    backgroundColor: 'rgba(30, 30, 30, 0.7)',
    borderRadius: 18,
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    alignSelf: 'flex-start',
    minWidth: 170,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumbnail: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#262626',
  },
  textCol: {
    justifyContent: 'center',
    gap: 2,
  },
  titleText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 19,
    maxWidth: 100,
  },
  subText: {
    color: '#939393',
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    lineHeight: 17,
  },
  closeButton: {
    width: 27,
    height: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  closeIcon: {
    width: 27,
    height: 27,
  },
  pressed: {
    opacity: 0.7,
  },
});
