import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { AttachedMedia } from '../domain/chatTypes';

interface ChatUserBubbleProps {
  text: string;
  media?: AttachedMedia;
}

export const ChatUserBubble = memo(function ChatUserBubble({
  text,
  media,
}: ChatUserBubbleProps) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.bubble}>
        {media?.uri ? (
          <Image
            source={{ uri: media.uri }}
            style={styles.mediaThumbnail}
            contentFit="cover"
          />
        ) : null}
        {text ? <AppText style={styles.text}>{text}</AppText> : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    alignItems: 'flex-end',
    marginVertical: 10,
    paddingHorizontal: 16,
  },
  bubble: {
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: 23,
    paddingHorizontal: 17,
    paddingVertical: 12,
    maxWidth: '82%',
    alignItems: 'flex-end',
  },
  text: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    lineHeight: 22,
  },
  mediaThumbnail: {
    width: 140,
    height: 100,
    borderRadius: 14,
    marginBottom: 6,
  },
});
