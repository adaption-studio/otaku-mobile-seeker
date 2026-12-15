import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';

const CANCEL_ICON = require('@/assets/swap-send-screen/Cancel.svg');

interface ReceiveHeaderProps {
  onClose: () => void;
}

export const ReceiveHeader = memo(function ReceiveHeader({ onClose }: ReceiveHeaderProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      {/* Receive Title Pill (Figma node 447:2465) */}
      <View style={styles.titlePill}>
        <AppText style={styles.titleText}>{t('portfolioUi.receive')}</AppText>
      </View>

      {/* Close Button (Figma node 447:2468) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close receive"
        onPress={onClose}
        style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
      >
        <Image source={CANCEL_ICON} style={styles.closeIcon} contentFit="contain" />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  titlePill: {
    height: 45,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    lineHeight: 21,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    width: 18,
    height: 18,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.96 }],
  },
});
