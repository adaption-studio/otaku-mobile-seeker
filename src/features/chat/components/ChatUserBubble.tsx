import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageLoadEventData } from 'expo-image';
import { memo, useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

const IMAGE_FRAME_WIDTH = 212;

const MIN_IMAGE_ASPECT = 0.78;

const MAX_IMAGE_ASPECT = 1.6;

const DEFAULT_IMAGE_ASPECT = 1;

export const ChatUserBubble = memo(function ChatUserBubble({
  text,
  media,
  token,
}: ChatUserBubbleProps) {
  const insets = useSafeAreaInsets();
  const [imageAspect, setImageAspect] = useState<number>(DEFAULT_IMAGE_ASPECT);
  const [previewOpen, setPreviewOpen] = useState(false);

  const mediaKind = media ? inferAttachmentKind(media) : undefined;

  const mediaPreviewUri =
    media?.thumbnailUri ?? (mediaKind === 'image' ? media?.uri : undefined);

  const trimmedText = text.trim();
  const hasText = trimmedText.length > 0;

  const handleImageLoad = useCallback((event: ImageLoadEventData) => {
    const { width, height } = event.source;

    if (width > 0 && height > 0) {
      const clamped = Math.min(MAX_IMAGE_ASPECT, Math.max(MIN_IMAGE_ASPECT, width / height));
      setImageAspect(clamped);
    }
  }, []);

  const computedImageHeight = Math.round(IMAGE_FRAME_WIDTH / imageAspect);

  return (
    <View style={styles.wrapper}>
      {/* Standalone Token Context Card (Above Text Bubble) */}
      {token ? (
        <View style={[styles.attachmentRow, hasText && styles.attachmentRowSpaced]}>
          <View style={styles.tokenContextCard}>
            {token.iconUrl ? (
              <Image
                source={{ uri: token.iconUrl }}
                style={styles.tokenContextIcon}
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
            <View style={styles.tokenContextCopy}>
              <AppText style={styles.tokenContextTicker} numberOfLines={1}>
                {token.symbol.startsWith('$') ? token.symbol : `$${token.symbol}`}
              </AppText>
              {token.name ? (
                <View style={styles.tokenContextPill}>
                  <AppText style={styles.tokenContextPillText} numberOfLines={1}>
                    {token.name}
                  </AppText>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      ) : null}

      {/* Standalone Document Attachment Card (Above Text Bubble) */}
      {media && mediaKind === 'document' ? (
        <View style={[styles.attachmentRow, hasText && styles.attachmentRowSpaced]}>
          <View style={styles.fileCard}>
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
        </View>
      ) : null}

      {/* Standalone Video Attachment (Above Text Bubble) */}
      {media && mediaKind === 'video' ? (
        <View style={[styles.attachmentRow, hasText && styles.attachmentRowSpaced]}>
          {mediaPreviewUri ? (
            <View style={styles.videoFrame}>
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
            <View style={styles.fileCard}>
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
          )}
        </View>
      ) : null}

      {/* Standalone Image Attachment (Above Text Bubble, adaptive aspect ratio + tap-to-view) */}
      {media && mediaKind === 'image' && mediaPreviewUri ? (
        <View style={[styles.attachmentRow, hasText && styles.attachmentRowSpaced]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View attached image full size"
            onPress={() => setPreviewOpen(true)}
            style={({ pressed }) => [
              styles.imageFrame,
              { width: IMAGE_FRAME_WIDTH, height: computedImageHeight },
              pressed && styles.pressedScale,
            ]}
          >
            <Image
              source={{ uri: mediaPreviewUri }}
              style={styles.mediaImage}
              contentFit="cover"
              onLoad={handleImageLoad}
            />
          </Pressable>
        </View>
      ) : null}

      {/* Clean Text-Only User Bubble */}
      {hasText ? (
        <View style={styles.bubble}>
          <AppText style={styles.text}>{trimmedText}</AppText>
        </View>
      ) : null}

      {/* Full-Screen Image Preview Modal */}
      {mediaPreviewUri && mediaKind === 'image' ? (
        <Modal
          visible={previewOpen}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setPreviewOpen(false)}
        >
          <View style={styles.lightboxBackdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close image preview"
              onPress={() => setPreviewOpen(false)}
              style={({ pressed }) => [
                styles.lightboxCloseBtn,
                { top: Math.max(insets.top + 12, 24) },
                pressed && styles.pressedScale,
              ]}
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </Pressable>

            <Pressable
              style={styles.lightboxStage}
              onPress={() => setPreviewOpen(false)}
            >
              <Image
                source={{ uri: mediaPreviewUri }}
                style={styles.lightboxImage}
                contentFit="contain"
              />
            </Pressable>
          </View>
        </Modal>
      ) : null}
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
  attachmentRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    maxWidth: '82%',
  },
  attachmentRowSpaced: {
    marginBottom: 6,
  },
  // Concentric geometry: outer 22 = inner 12 + padding 10
  tokenContextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    borderRadius: 22,
    padding: 10,
    paddingRight: 14,
    gap: 10,
    maxWidth: '100%',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  tokenContextIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#2A2A2D',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  tokenFallback: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenFallbackText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayBold,
    fontSize: 13,
  },
  tokenContextCopy: {
    flexShrink: 1,
    gap: 4,
  },
  tokenContextTicker: {
    color: '#FFFFFF',
    fontFamily: Fonts.displaySemibold,
    fontSize: 14,
    lineHeight: 18,
  },
  tokenContextPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  tokenContextPillText: {
    color: 'rgba(255, 255, 255, 0.70)',
    fontFamily: Fonts.displayMedium,
    fontSize: 11,
    lineHeight: 14,
  },
  imageFrame: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#1E1E21',
    // better-ui Principle 8: pure white 1px low-opacity image outline in dark mode
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  videoFrame: {
    width: 212,
    height: 132,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#1E1E21',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  pressedScale: {
    opacity: 0.92,
    transform: [{ scale: 0.96 }],
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightboxCloseBtn: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxStage: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 72,
  },
  lightboxImage: {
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
  // Concentric file card (16 = 10 + 6)
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 6,
    paddingRight: 12,
    gap: 10,
    maxWidth: '100%',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  docIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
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
    borderRadius: 10,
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
  bubble: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 11,
    maxWidth: '82%',
  },
  text: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 16.5,
    lineHeight: 22,
  },
});
