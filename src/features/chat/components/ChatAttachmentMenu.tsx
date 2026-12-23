import { Ionicons } from '@expo/vector-icons';
import { memo, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';

export type ChatAttachmentAction = 'camera' | 'photos' | 'video' | 'document' | 'connectors';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface AttachmentMenuOption {
  readonly id: ChatAttachmentAction;
  readonly title: string;
  readonly subtitle: string;
  readonly icon: IoniconName;
  readonly iconColor: string;
  readonly badgeBg: string;
  readonly opticalOffsetX?: number;
}

const ATTACHMENT_OPTIONS: readonly AttachmentMenuOption[] = [
  {
    id: 'camera',
    title: 'Camera',
    subtitle: 'Take a live photo',
    icon: 'camera-outline',
    iconColor: '#FF6B6E',
    badgeBg: 'rgba(255, 66, 69, 0.14)',
  },
  {
    id: 'photos',
    title: 'Photos',
    subtitle: 'Choose from photo library',
    icon: 'image-outline',
    iconColor: '#38BDF8',
    badgeBg: 'rgba(56, 189, 248, 0.14)',
  },
  {
    id: 'video',
    title: 'Video',
    subtitle: 'Upload a video clip',
    icon: 'videocam-outline',
    iconColor: '#C084FC',
    badgeBg: 'rgba(192, 132, 252, 0.14)',
    opticalOffsetX: 0.5,
  },
  {
    id: 'document',
    title: 'Documents',
    subtitle: 'PDF, TXT, MD, CSV, or JSON',
    icon: 'document-text-outline',
    iconColor: '#3DD68C',
    badgeBg: 'rgba(61, 214, 140, 0.14)',
  },
  {
    id: 'connectors',
    title: 'Connectors',
    subtitle: 'Notion, PayBox, Sheets & MCPs',
    icon: 'extension-puzzle-outline',
    iconColor: '#F59E0B',
    badgeBg: 'rgba(245, 158, 11, 0.14)',
  },
];

interface ChatAttachmentMenuProps {
  visible: boolean;
  onSelect: (action: ChatAttachmentAction) => void;
  onClose: () => void;
}

/**
 * Floating attachment popover anchored above the `+` button in `ChatInputBar`.
 *
 * Rendered in-tree (rather than an Android Dialog `<Modal>`) so it moves smoothly
 * with `useChatKeyboardAnimation` without stealing soft-keyboard focus.
 * Applies `better-ui` concentric radii (`outer 20 = inner 14 + padding 6`),
 * layered ambient shadow depth, staggered entrance, subtle exit, `0.96` press scale,
 * and >= 44x44px touch targets.
 */
export const ChatAttachmentMenu = memo(function ChatAttachmentMenu({
  visible,
  onSelect,
  onClose,
}: ChatAttachmentMenuProps) {
  if (!visible) {
    return null;
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss attachment menu"
        onPress={onClose}
        style={styles.dismissBackdrop}
      />

      <Animated.View
        entering={FadeInDown.duration(150)}
        exiting={FadeOutDown.duration(110)}
        style={styles.popover}
      >
        <View style={styles.headerRow}>
          <AppText style={styles.headerLabel}>Add to Chat</AppText>
        </View>

        {ATTACHMENT_OPTIONS.map((option, index) => (
          <Animated.View
            key={option.id}
            entering={FadeInDown.delay(index * 38).duration(175)}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${option.title}: ${option.subtitle}`}
              onPress={() => onSelect(option.id)}
              style={({ pressed }) => [
                styles.optionRow,
                pressed && styles.optionRowPressed,
              ]}
            >
              <View style={[styles.iconBadge, { backgroundColor: option.badgeBg }]}>
                <Ionicons
                  name={option.icon}
                  size={19}
                  color={option.iconColor}
                  style={
                    option.opticalOffsetX
                      ? { transform: [{ translateX: option.opticalOffsetX }] }
                      : undefined
                  }
                />
              </View>

              <View style={styles.optionCopy}>
                <AppText numberOfLines={1} style={styles.optionTitle}>
                  {option.title}
                </AppText>
                <AppText numberOfLines={1} style={styles.optionSubtitle}>
                  {option.subtitle}
                </AppText>
              </View>
            </Pressable>
          </Animated.View>
        ))}
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  dismissBackdrop: {
    position: 'absolute',
    top: -1200,
    bottom: -160,
    left: -40,
    right: -40,
    zIndex: 30,
  },
  // Concentric geometry: outerRadius (20) = inner row radius (14) + container padding (6)
  popover: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    marginBottom: 10,
    width: 260,
    backgroundColor: '#212124',
    borderRadius: 20,
    padding: 6,
    zIndex: 40,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 16,
  },
  headerRow: {
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 6,
  },
  headerLabel: {
    color: 'rgba(255, 255, 255, 0.42)',
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: 0.2,
  },
  optionRow: {
    minHeight: 52,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  optionRowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    transform: [{ scale: 0.96 }],
  },
  // Concentric badge inside row: 14 - 4 = 10px radius
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCopy: {
    flex: 1,
    justifyContent: 'center',
    gap: 1,
  },
  optionTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    lineHeight: 19,
  },
  optionSubtitle: {
    color: 'rgba(255, 255, 255, 0.46)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 16,
  },
});
