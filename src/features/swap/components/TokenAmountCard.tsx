import { Image } from 'expo-image';
import { memo, useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { sanitizeDecimalInput } from '../domain/swapHelpers';
import type { SwapToken } from '../domain/swapTypes';

const ARROWS_CLOCKWISE = require('@/assets/swap-send-screen/ArrowsClockwise.svg');

const INFO_ICON = require('@/assets/swap-send-screen/info_icon.svg');

const CHEVRON_ICON = require('@/assets/swap-send-screen/chevron.svg');

interface AmountTypographyMetrics {
  readonly fontSize: number;
  readonly lineHeight: number;
}

function resolveAmountTypography(displayValue: string): AmountTypographyMetrics {
  const len = displayValue.length;

  if (len <= 7) {
    return { fontSize: 42, lineHeight: 50 };
  }

  if (len <= 10) {
    return { fontSize: 34, lineHeight: 42 };
  }

  if (len <= 14) {
    return { fontSize: 26, lineHeight: 34 };
  }

  return { fontSize: 22, lineHeight: 30 };
}

interface TokenAmountCardProps {
  token: SwapToken;
  amount: string;
  onChangeAmount?: (text: string) => void;
  dollarAmount: string;
  onPressTokenSelect?: () => void;
  onPressDollarToggle?: () => void;
  isEditable?: boolean;
  isQuoting?: boolean;
  showFeeInfo?: boolean;
  feeText?: string;
}

export const TokenAmountCard = memo(function TokenAmountCard({
  token,
  amount,
  onChangeAmount,
  dollarAmount,
  onPressTokenSelect,
  onPressDollarToggle,
  isEditable = true,
  isQuoting = false,
  showFeeInfo = false,
  feeText = 'fees 0.1%',
}: TokenAmountCardProps) {
  const maxDecimals = token.decimals ?? 9;
  const displayAmount = amount.length > 0 ? amount : '0';

  const metrics = useMemo(
    () => resolveAmountTypography(displayAmount),
    [displayAmount],
  );

  const handleChangeText = useCallback(
    (text: string) => {
      onChangeAmount?.(sanitizeDecimalInput(text, maxDecimals));
    },
    [onChangeAmount, maxDecimals],
  );

  return (
    <View style={styles.card}>
      {/* Top Row: Amount & Token Selector */}
      <View style={styles.topRow}>
        <View style={styles.amountContainer}>
          {isEditable ? (
            <TextInput
              value={amount}
              onChangeText={handleChangeText}
              keyboardType="decimal-pad"
              inputMode="decimal"
              autoCorrect={false}
              autoCapitalize="none"
              spellCheck={false}
              maxLength={22}
              numberOfLines={1}
              allowFontScaling={false}
              placeholder="0"
              placeholderTextColor="rgba(255, 255, 255, 0.3)"
              style={[
                styles.amountInput,
                {
                  fontSize: metrics.fontSize,
                  lineHeight: metrics.lineHeight,
                  minHeight: metrics.lineHeight + 4,
                },
              ]}
            />
          ) : (
            <View style={styles.readOnlyRow}>
              <AppText
                allowFontScaling={false}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.65}
                style={[
                  styles.amountText,
                  isQuoting && styles.amountQuoting,
                  {
                    fontSize: metrics.fontSize,
                    lineHeight: metrics.lineHeight,
                  },
                ]}
              >
                {displayAmount}
              </AppText>
              {isQuoting ? (
                <ActivityIndicator size="small" color="rgba(255, 255, 255, 0.55)" />
              ) : null}
            </View>
          )}
        </View>

        {/* Token Selector Pill (Figma node 447:2265 / 447:2278) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Select token, currently ${token.ticker}`}
          onPress={onPressTokenSelect}
          style={({ pressed }) => [styles.tokenPill, pressed && styles.pressed]}
        >
          <Image source={token.icon} style={styles.tokenIcon} contentFit="cover" />
          <AppText style={styles.tokenTicker}>{token.ticker}</AppText>
          <Image source={CHEVRON_ICON} style={styles.chevronIcon} contentFit="contain" />
        </Pressable>
      </View>

      {/* Bottom Row: Dollar Pill & Fee Info */}
      <View style={styles.bottomRow}>
        {/* Dollar Pill (Figma node 447:2270 / 447:2284) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Value ${dollarAmount}`}
          onPress={onPressDollarToggle}
          style={({ pressed }) => [styles.dollarPill, pressed && styles.pressed]}
        >
          <Image
            source={ARROWS_CLOCKWISE}
            style={styles.switchIcon}
            contentFit="contain"
          />
          <AppText style={styles.dollarText}>{dollarAmount}</AppText>
        </Pressable>

        {/* Fee Info (Figma node 447:2287) */}
        {showFeeInfo ? (
          <View style={styles.feeContainer}>
            <AppText style={styles.feeLabel}>Auto</AppText>
            <View style={styles.feeValueGroup}>
              <AppText style={styles.feeText}>{feeText}</AppText>
              <Image source={INFO_ICON} style={styles.infoIcon} contentFit="contain" />
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    width: '100%',
    minHeight: 142,
    backgroundColor: '#202020',
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 14,
    paddingVertical: 14,
    justifyContent: 'space-between',
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    minHeight: 58,
  },
  amountContainer: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    paddingLeft: 4,
    paddingRight: 4,
  },
  readOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  amountInput: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    paddingVertical: 0,
    paddingHorizontal: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontVariant: ['tabular-nums'],
  },
  amountText: {
    flexShrink: 1,
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  amountQuoting: {
    opacity: 0.55,
  },
  tokenPill: {
    height: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 100,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  tokenIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  tokenTicker: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    lineHeight: 21,
  },
  chevronIcon: {
    width: 6,
    height: 12,
    opacity: 0.8,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 45,
  },
  dollarPill: {
    height: 45,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 100,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  switchIcon: {
    width: 18,
    height: 18,
  },
  dollarText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    lineHeight: 21,
  },
  feeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 6,
  },
  feeLabel: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
    opacity: 0.8,
  },
  feeValueGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  feeText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
  infoIcon: {
    width: 12,
    height: 12,
    opacity: 0.8,
  },
  pressed: {
    opacity: 0.7,
  },
});
