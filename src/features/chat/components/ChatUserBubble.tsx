import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { AttachedMedia, AttachedToken } from '../domain/chatTypes';

interface ChatUserBubbleProps {
  text: string;
  media?: AttachedMedia;
  token?: AttachedToken;
}

export const ChatUserBubble = memo(function ChatUserBubble({
  text,
  media,
  token,
}: ChatUserBubbleProps) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.bubble}>
        {token ? (
          <View style={styles.tokenChip}>
            {token.iconUrl ? (
              <Image
                source={{ uri: token.iconUrl }}
                style={styles.tokenIcon}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            ) : (
              <View style={styles.tokenFallback}>
                <AppText style={styles.tokenFallbackText}>
                  {token.symbol.slice(0, 2).toUpperCase()}
                </AppText>
              </View>
            )}
            <AppText style={styles.tokenSymbol} numberOfLines={1}>
              {token.symbol.startsWith('$') ? token.symbol : `$${token.symbol}`}
            </AppText>
            {token.name ? (
              <AppText style={styles.tokenName} numberOfLines={1}>
                {token.name}
              </AppText>
            ) : null}
          </View>
        ) : null}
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
  tokenChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 999,
    paddingVertical: 5,
    paddingLeft: 6,
    paddingRight: 11,
    marginBottom: 8,
    gap: 6,
    maxWidth: '100%',
  },
  tokenIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  tokenFallback: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenFallbackText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayBold,
    fontSize: 9,
  },
  tokenSymbol: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayBold,
    fontSize: 13,
  },
  tokenName: {
    color: 'rgba(255, 255, 255, 0.65)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    flexShrink: 1,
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
