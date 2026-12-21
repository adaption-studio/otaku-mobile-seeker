import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import {
  formatAttachmentBadgeLabel,
  formatAttachmentSubtitle,
  inferAttachmentKind,
} from '../domain/chatHelpers';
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
  const mediaKind = media ? inferAttachmentKind(media) : undefined;

  const mediaPreviewUri =
    media?.thumbnailUri ?? (mediaKind === 'image' ? media?.uri : undefined);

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

        {media && mediaKind === 'document' ? (
          <View style={styles.fileChip}>
            <View style={styles.docIconBadge}>
              <Ionicons name="document-text" size={16} color="#3DD68C" />
              <AppText style={styles.docBadgeText}>
                {formatAttachmentBadgeLabel(media)}
              </AppText>
            </View>
            <View style={styles.fileCopy}>
              <AppText numberOfLines={1} style={styles.fileTitle}>
                {media.name ?? 'Document'}
              </AppText>
              <AppText numberOfLines={1} style={styles.fileSub}>
                {formatAttachmentSubtitle(media)}
              </AppText>
            </View>
          </View>
        ) : null}

        {media && mediaKind === 'video' ? (
          mediaPreviewUri ? (
            <View style={styles.mediaFrame}>
              <Image
                source={{ uri: mediaPreviewUri }}
                style={styles.mediaImage}
                contentFit="cover"
              />
              <View style={styles.videoOverlayPill}>
                <Ionicons
                  name="play"
                  size={12}
                  color="#FFFFFF"
                  style={styles.opticalPlay}
                />
                <AppText style={styles.videoOverlayText}>
                  {formatAttachmentSubtitle(media)}
                </AppText>
              </View>
            </View>
          ) : (
            <View style={styles.fileChip}>
              <View style={styles.videoIconBadge}>
                <Ionicons
                  name="play"
                  size={16}
                  color="#C084FC"
                  style={styles.opticalPlay}
                />
              </View>
              <View style={styles.fileCopy}>
                <AppText numberOfLines={1} style={styles.fileTitle}>
                  {media.name ?? 'Video clip'}
                </AppText>
                <AppText numberOfLines={1} style={styles.fileSub}>
                  {formatAttachmentSubtitle(media)}
                </AppText>
              </View>
            </View>
          )
        ) : null}

        {media && mediaKind === 'image' && mediaPreviewUri ? (
          <View style={styles.mediaFrame}>
            <Image
              source={{ uri: mediaPreviewUri }}
              style={styles.mediaImage}
              contentFit="cover"
            />
          </View>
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
  // Concentric geometry: outer 23 -> inner attachment card 15 (padding inset ~8px)
  bubble: {
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: 23,
    paddingHorizontal: 16,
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
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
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
  mediaFrame: {
    width: 156,
    height: 112,
    borderRadius: 15,
    overflow: 'hidden',
    marginBottom: 8,
    backgroundColor: '#242427',
    // better-ui Principle 8: pure white 1px low-opacity image outline
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  videoOverlayPill: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 0, 0, 0.66)',
  },
  videoOverlayText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 11,
    lineHeight: 14,
  },
  opticalPlay: {
    transform: [{ translateX: 0.75 }],
  },
  // Concentric file chip inside bubble (15 = 9 + 6)
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 15,
    padding: 6,
    paddingRight: 12,
    marginBottom: 8,
    gap: 10,
    maxWidth: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  docIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: 'rgba(61, 214, 140, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  docBadgeText: {
    color: '#3DD68C',
    fontFamily: Fonts.displayBold,
    fontSize: 8,
    lineHeight: 10,
  },
  videoIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: 'rgba(192, 132, 252, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileCopy: {
    flexShrink: 1,
    justifyContent: 'center',
    gap: 1,
  },
  fileTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    lineHeight: 18,
  },
  fileSub: {
    color: 'rgba(255, 255, 255, 0.52)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 15,
  },
  text: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    lineHeight: 22,
  },
});
