import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { formatPercentChange, formatPrice } from '../domain/chatHelpers';
import type { AttachedToken } from '../domain/chatTypes';

const CLOSE_ICON = require('@/assets/chatbot-screen/button_close.svg');

const DEFAULT_TOKEN_ICON = require('@/assets/home-screen/token/solana.png');

interface ChatAttachedTokenCardProps {
  token: AttachedToken;
  onDismiss: () => void;
}

export const ChatAttachedTokenCard = memo(function ChatAttachedTokenCard({
  token,
  onDismiss,
}: ChatAttachedTokenCardProps) {
  const percentInfo = formatPercentChange(token.priceChange);
  const formattedPrice = formatPrice(token.price);

  return (
    <View style={styles.container}>
      {/* Token Avatar */}
      <View style={styles.avatarWrapper}>
        <Image
          source={token.iconUrl ? { uri: token.iconUrl } : DEFAULT_TOKEN_ICON}
          style={styles.avatar}
          contentFit="cover"
        />
      </View>

      {/* Middle: Token Name & 1h Change */}
      <View style={styles.infoCol}>
        <View style={styles.nameRow}>
          <AppText numberOfLines={1} style={styles.nameText}>
            {token.name}
          </AppText>
          <AppText style={styles.symbolText}>{token.symbol.startsWith('$') ? token.symbol : `$${token.symbol}`}</AppText>
        </View>

        <View style={styles.changeRow}>
          <AppText style={styles.intervalText}>1h</AppText>
          <AppText
            style={[
              styles.changeText,
              percentInfo.isPositive ? styles.positiveText : styles.negativeText,
            ]}
          >
            {percentInfo.text}
          </AppText>
        </View>
      </View>

      {/* Right: Price & MCAP */}
      <View style={styles.priceCol}>
        <AppText style={styles.priceText}>{formattedPrice}</AppText>
        <View style={styles.mcapRow}>
          <AppText style={styles.mcapLabel}>MCAP</AppText>
          <AppText style={styles.mcapValue}>{token.marketCap ?? '$580K'}</AppText>
        </View>
      </View>

      {/* Close Button (Figma node 457:595) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove token"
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
    width: '100%',
    height: 56,
    backgroundColor: 'rgba(30, 30, 30, 0.7)',
    borderRadius: 18,
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  avatarWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#1E1E1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
  },
  infoCol: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nameText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 19,
    maxWidth: 90,
  },
  symbolText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 19,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  intervalText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
  changeText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
  positiveText: {
    color: '#27C840',
  },
  negativeText: {
    color: '#FF4245',
  },
  priceCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
  },
  priceText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 19,
    textAlign: 'right',
  },
  mcapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mcapLabel: {
    color: '#FEBC2F',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
  mcapValue: {
    color: '#FEBC2F',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
  closeButton: {
    width: 27,
    height: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  closeIcon: {
    width: 27,
    height: 27,
  },
  pressed: {
    opacity: 0.7,
  },
});
