import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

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
  return (
    <View style={styles.container}>
      {/* Receive Button (Figma node 446:1660) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Receive tokens"
        onPress={onReceive}
        style={({ pressed }) => [styles.actionButton, styles.wideButton, pressed && styles.pressed]}>
        <Image
          source={RECEIVE_ICON}
          style={styles.icon}
          contentFit="contain"
        />
        <AppText style={styles.buttonLabel}>Receive</AppText>
      </Pressable>

      {/* Send Button (Figma node 446:1666) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send tokens"
        onPress={onSend}
        style={({ pressed }) => [styles.actionButton, styles.wideButton, pressed && styles.pressed]}>
        <Image
          source={SEND_ICON}
          style={styles.icon}
          contentFit="contain"
        />
        <AppText style={styles.buttonLabel}>Send</AppText>
      </Pressable>

      {/* Swap Button (Figma node 446:1672) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Swap tokens"
        onPress={onSwap}
        style={({ pressed }) => [styles.actionButton, styles.swapButton, pressed && styles.pressed]}>
        <Image
          source={SWAP_ICON}
          style={styles.icon}
          contentFit="contain"
        />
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
  actionButton: {
    height: 48,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wideButton: {
    flex: 1,
    maxWidth: 132,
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
