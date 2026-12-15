import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SquircleView } from 'expo-squircle-view';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';

const RECEIVE_ICON = require('@/assets/home-screen/recieve.svg');

const SEND_ICON = require('@/assets/home-screen/send.svg');

const SWAP_ICON = require('@/assets/home-screen/swap.svg');

type PortfolioActionsProps = {
  onReceive?: () => void;
  onSend?: () => void;
  onSwap?: () => void;
};

export const PortfolioActions = memo(function PortfolioActions({
  onReceive,
  onSend,
  onSwap,
}: PortfolioActionsProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      {/* Receive Button (Figma node 446:1660) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Receive tokens"
        onPress={onReceive}
        style={({ pressed }) => [styles.wideWrapper, pressed && styles.pressed]}>
        <SquircleView
          cornerSmoothing={100}
          preserveSmoothing={true}
          style={[styles.actionButton, styles.wideButton]}>
          <Image
            source={RECEIVE_ICON}
            style={styles.icon}
            contentFit="contain"
          />
          <AppText
            style={styles.buttonLabel}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {t('portfolioUi.receive')}
          </AppText>
        </SquircleView>
      </Pressable>

      {/* Send Button (Figma node 446:1666) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send tokens"
        onPress={onSend}
        style={({ pressed }) => [styles.wideWrapper, pressed && styles.pressed]}>
        <SquircleView
          cornerSmoothing={100}
          preserveSmoothing={true}
          style={[styles.actionButton, styles.wideButton]}>
          <Image
            source={SEND_ICON}
            style={styles.icon}
            contentFit="contain"
          />
          <AppText
            style={styles.buttonLabel}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {t('portfolioUi.send')}
          </AppText>
        </SquircleView>
      </Pressable>

      {/* Swap Button (Figma node 446:1672) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Swap tokens"
        onPress={onSwap}
        style={({ pressed }) => [styles.swapWrapper, pressed && styles.pressed]}>
        <SquircleView
          cornerSmoothing={100}
          preserveSmoothing={true}
          style={[styles.actionButton, styles.swapButton]}>
          <Image
            source={SWAP_ICON}
            style={styles.icon}
            contentFit="contain"
          />
        </SquircleView>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 0,
    marginTop: 20,
  },
  wideWrapper: {
    flex: 1,
    maxWidth: 132,
  },
  swapWrapper: {
    width: 48,
  },
  actionButton: {
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wideButton: {
    width: '100%',
    gap: 6,
    paddingHorizontal: 16,
  },
  swapButton: {
    width: 48,
  },
  icon: {
    width: 24,
    height: 24,
  },
  buttonLabel: {
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }],
  },
});

