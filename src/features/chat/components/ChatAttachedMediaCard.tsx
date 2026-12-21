import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import {
  formatAttachmentBadgeLabel,
  formatAttachmentSubtitle,
  inferAttachmentKind,
} from '../domain/chatHelpers';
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
  const kind = inferAttachmentKind(media);
  const badgeLabel = formatAttachmentBadgeLabel(media);
  const subtitle = formatAttachmentSubtitle(media);
  const previewUri = media.thumbnailUri ?? (kind === 'image' ? media.uri : undefined);

  return (
    <View style={styles.container}>
      <View style={styles.leftGroup}>
        {kind === 'document' ? (
          <View style={styles.documentBadge}>
            <Ionicons name="document-text" size={16} color="#3DD68C" />
            <AppText numberOfLines={1} style={styles.documentExt}>
              {badgeLabel}
            </AppText>
          </View>
        ) : previewUri ? (
          <View style={styles.thumbnailFrame}>
            <Image
              source={{ uri: previewUri }}
              style={styles.thumbnailImage}
              contentFit="cover"
            />
            {kind === 'video' ? (
              <View style={styles.videoPlayOverlay}>
                <Ionicons
                  name="play"
                  size={12}
                  color="#FFFFFF"
                  style={styles.opticalPlayIcon}
                />
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.videoFallbackBadge}>
            <Ionicons
              name="play"
              size={16}
              color="#C084FC"
              style={styles.opticalPlayIcon}
            />
          </View>
        )}

        <View style={styles.textCol}>
          <AppText numberOfLines={1} style={styles.titleText}>
            {media.name ?? (kind === 'video' ? 'Video clip' : kind === 'document' ? 'Document' : 'Photo')}
          </AppText>
          <AppText numberOfLines={1} style={styles.subText}>
            {subtitle}
          </AppText>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove attachment"
        hitSlop={10}
        onPress={onDismiss}
        style={({ pressed }) => [styles.closeButton, pressed && styles.pressedScale]}
      >
        <Image source={CLOSE_ICON} style={styles.closeIcon} contentFit="contain" />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  // Concentric geometry inside composer (radius 24): outer 16 = inner 10 + padding 6
  container: {
    minHeight: 56,
    backgroundColor: 'rgba(32, 32, 35, 0.85)',
    borderRadius: 16,
    padding: 6,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    alignSelf: 'flex-start',
    minWidth: 184,
    maxWidth: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  thumbnailFrame: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#262629',
    overflow: 'hidden',
    // better-ui Principle 8: pure white 1px low-opacity image outline in dark mode
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  videoPlayOverlay: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Optical centering for asymmetric play triangle
  opticalPlayIcon: {
    transform: [{ translateX: 1 }],
  },
  videoFallbackBadge: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: 'rgba(192, 132, 252, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  documentBadge: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: 'rgba(61, 214, 140, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(61, 214, 140, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  documentExt: {
    color: '#3DD68C',
    fontFamily: Fonts.displayBold,
    fontSize: 9,
    lineHeight: 11,
    letterSpacing: 0.3,
  },
  textCol: {
    justifyContent: 'center',
    gap: 2,
    flexShrink: 1,
  },
  titleText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    lineHeight: 18,
    maxWidth: 176,
  },
  subText: {
    color: 'rgba(255, 255, 255, 0.50)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 15,
  },
  closeButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  closeIcon: {
    width: 26,
    height: 26,
  },
  pressedScale: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
