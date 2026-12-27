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
import { formatTokenBalanceDisplay, sanitizeDecimalInput } from '../domain/swapHelpers';
import type { SwapToken } from '../domain/swapTypes';

const ARROWS_CLOCKWISE = require('@/assets/swap-send-screen/ArrowsClockwise.svg');

const INFO_ICON = require('@/assets/swap-send-screen/info_icon.svg');

const CHEVRON_ICON = require('@/assets/swap-send-screen/chevron.svg');

const BALANCE_HIT_SLOP = { top: 10, bottom: 8, left: 10, right: 8 } as const;

const PRESET_PILL_HIT_SLOP = { top: 5, bottom: 5, left: 2, right: 2 } as const;

export type AmountQuickPreset = 'half' | 'max' | null;

interface AmountTypographyMetrics {
  readonly fontSize: number;
  readonly lineHeight: number;
}

function resolveAmountTypography(displayValue: string): AmountTypographyMetrics {
  const len = displayValue.length;

  if (len <= 7) {
    return { fontSize: 40, lineHeight: 48 };
  }

  if (len <= 10) {
    return { fontSize: 33, lineHeight: 40 };
  }

  if (len <= 14) {
    return { fontSize: 26, lineHeight: 34 };
  }

  return { fontSize: 22, lineHeight: 30 };
}

interface TokenAmountCardProps {
  label?: string;
  token: SwapToken;
  amount: string;
  onChangeAmount?: (text: string) => void;
  dollarAmount: string;
  onPressTokenSelect?: () => void;
  onPressDollarToggle?: () => void;
  onPressHalf?: () => void;
  onPressMax?: () => void;
  activePreset?: AmountQuickPreset;
  hasInsufficientBalance?: boolean;
  isEditable?: boolean;
  isQuoting?: boolean;
  showFeeInfo?: boolean;
  feeText?: string;
}

export const TokenAmountCard = memo(function TokenAmountCard({
  label,
  token,
  amount,
  onChangeAmount,
  dollarAmount,
  onPressTokenSelect,
  onPressDollarToggle,
  onPressHalf,
  onPressMax,
  activePreset = null,
  hasInsufficientBalance = false,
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

  const balanceLabel = useMemo(
    () => formatTokenBalanceDisplay(token.balance, token.ticker),
    [token.balance, token.ticker],
  );

  const showQuickPresets = isEditable && (onPressHalf !== undefined || onPressMax !== undefined);

  const handleChangeText = useCallback(
    (text: string) => {
      onChangeAmount?.(sanitizeDecimalInput(text, maxDecimals));
    },
    [onChangeAmount, maxDecimals],
  );

  return (
    <View style={[styles.card, hasInsufficientBalance && styles.cardError]}>
      {/* Meta Row: Directional Label & Live Available Balance */}
      <View style={styles.metaRow}>
        <AppText style={styles.cardLabel}>
          {label ?? (isEditable ? 'Amount' : 'Receive')}
        </AppText>

        {isEditable && onPressMax !== undefined ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Available balance ${balanceLabel}. Tap to use max`}
            hitSlop={BALANCE_HIT_SLOP}
            onPress={onPressMax}
            style={({ pressed }) => [styles.balancePressable, pressed && styles.scalePressed]}
          >
            <AppText
              allowFontScaling={false}
              style={[
                styles.balanceText,
                hasInsufficientBalance && styles.balanceTextError,
              ]}
            >
              {hasInsufficientBalance ? `Insufficient · ${balanceLabel}` : `Balance: ${balanceLabel}`}
            </AppText>
          </Pressable>
        ) : (
          <AppText allowFontScaling={false} style={styles.balanceText}>
            {`Balance: ${balanceLabel}`}
          </AppText>
        )}
      </View>

      {/* Main Row: Amount & Token Selector */}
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
              placeholderTextColor="rgba(255, 255, 255, 0.28)"
              style={[
                styles.amountInput,
                hasInsufficientBalance && styles.amountInputError,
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

        {/* Token Selector Pill — concentric radius 14 inside radius 28 card (padding 14) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Select token, currently ${token.ticker}`}
          onPress={onPressTokenSelect}
          style={({ pressed }) => [styles.tokenPill, pressed && styles.scalePressed]}
        >
          <Image source={token.icon} style={styles.tokenIcon} contentFit="cover" />
          <AppText style={styles.tokenTicker}>{token.ticker}</AppText>
          <Image source={CHEVRON_ICON} style={styles.chevronIcon} contentFit="contain" />
        </Pressable>
      </View>

      {/* Bottom Row: Fiat Value & Quick-Fill Presets (50% / MAX) or Fee Info */}
      <View style={styles.bottomRow}>
        {onPressDollarToggle !== undefined ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Value ${dollarAmount}`}
            onPress={onPressDollarToggle}
            style={({ pressed }) => [styles.dollarPill, pressed && styles.scalePressed]}
          >
            <Image
              source={ARROWS_CLOCKWISE}
              style={styles.switchIcon}
              contentFit="contain"
            />
            <AppText allowFontScaling={false} style={styles.dollarText}>
              {dollarAmount}
            </AppText>
          </Pressable>
        ) : (
          <View style={styles.dollarPill}>
            <Image
              source={ARROWS_CLOCKWISE}
              style={styles.switchIcon}
              contentFit="contain"
            />
            <AppText allowFontScaling={false} style={styles.dollarText}>
              {dollarAmount}
            </AppText>
          </View>
        )}

        {showQuickPresets ? (
          <View style={styles.presetTray}>
            {onPressHalf !== undefined ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Use 50 percent of ${token.ticker} balance`}
                hitSlop={PRESET_PILL_HIT_SLOP}
                onPress={onPressHalf}
                style={({ pressed }) => [
                  styles.presetPill,
                  activePreset === 'half' && styles.presetPillActive,
                  pressed && styles.scalePressed,
                ]}
              >
                <AppText
                  allowFontScaling={false}
                  style={[
                    styles.presetText,
                    activePreset === 'half' && styles.presetTextActive,
                  ]}
                >
                  50%
                </AppText>
              </Pressable>
            ) : null}

            {onPressMax !== undefined ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Use max available ${token.ticker} balance`}
                hitSlop={PRESET_PILL_HIT_SLOP}
                onPress={onPressMax}
                style={({ pressed }) => [
                  styles.presetPill,
                  activePreset === 'max' && styles.presetPillActive,
                  pressed && styles.scalePressed,
                ]}
              >
                <AppText
                  allowFontScaling={false}
                  style={[
                    styles.presetText,
                    styles.presetMaxText,
                    activePreset === 'max' && styles.presetTextActive,
                  ]}
                >
                  MAX
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : showFeeInfo ? (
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
    minHeight: 162,
    backgroundColor: '#202020',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 14,
    paddingVertical: 14,
    justifyContent: 'space-between',
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 4,
  },
  cardError: {
    borderColor: 'rgba(255, 66, 69, 0.36)',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    minHeight: 20,
    gap: 8,
  },
  cardLabel: {
    color: 'rgba(255, 255, 255, 0.48)',
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 16,
  },
  balancePressable: {
    flexShrink: 1,
  },
  balanceText: {
    color: 'rgba(255, 255, 255, 0.58)',
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  balanceTextError: {
    color: '#FF6B6E',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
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
  amountInputError: {
    color: '#FF6B6E',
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
    height: 46,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    paddingLeft: 10,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  tokenIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  tokenTicker: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 17,
    lineHeight: 20,
  },
  chevronIcon: {
    width: 6,
    height: 12,
    opacity: 0.8,
    marginLeft: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 42,
    gap: 8,
  },
  dollarPill: {
    height: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  switchIcon: {
    width: 16,
    height: 16,
    opacity: 0.72,
  },
  dollarText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  presetTray: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 14,
    padding: 3,
    gap: 4,
    flexShrink: 0,
  },
  presetPill: {
    height: 34,
    minWidth: 50,
    paddingHorizontal: 11,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  presetPillActive: {
    backgroundColor: 'rgba(255, 66, 69, 0.2)',
  },
  presetText: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: 0.2,
    fontVariant: ['tabular-nums'],
  },
  presetMaxText: {
    fontFamily: Fonts.semibold,
    letterSpacing: 0.4,
  },
  presetTextActive: {
    color: '#FF6B6E',
  },
  feeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 6,
  },
  feeLabel: {
    color: 'rgba(255, 255, 255, 0.56)',
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 14,
  },
  feeValueGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  feeText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 14,
  },
  infoIcon: {
    width: 12,
    height: 12,
    opacity: 0.75,
  },
  scalePressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
