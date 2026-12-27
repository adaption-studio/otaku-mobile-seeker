import { BlurView } from 'expo-blur';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import {
  computeQuickFillAmount,
  formatTokenBalanceDisplay,
  sanitizeDecimalInput,
} from '@/features/swap/domain/swapHelpers';
import type { PredictQuote, PredictSide } from '@/services/prediction/predictionApi';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { USDC_MINT } from '@/shared/tokens/tokenMetadata';
import { useWalletTokens } from '@/shared/tokens/useWalletTokens';
import { predictRepository } from '../data/predictRepository';
import type { PredictOutcomeItem } from '../domain/predictTypes';

type PredictOrderModalProps = {
  visible: boolean;
  marketId: string;
  outcome: PredictOutcomeItem | null;
  marketTitle: string;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (outcome: PredictOutcomeItem, amountUsdc: string) => Promise<boolean | void>;
};

/** Official Jupiter Prediction API v1 minimum buy deposit ($5.00 USDC = 5,000,000 micro-USDC). */
const MIN_PREDICTION_ORDER_USDC = 5;

const BALANCE_HIT_SLOP = { top: 10, bottom: 8, left: 10, right: 8 } as const;

const PRESET_HIT_SLOP = { top: 6, bottom: 6, left: 3, right: 3 } as const;

export const PredictOrderModal = memo(function PredictOrderModal({
  visible,
  marketId,
  outcome,
  marketTitle,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}: PredictOrderModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { tokens } = useWalletTokens();
  const [amount, setAmountState] = useState('');

  const usdcBalance = useMemo(() => {
    const usdc = tokens.find(
      (tok) => tok.mint === USDC_MINT || tok.id.toLowerCase() === 'usdc',
    );

    return usdc?.balance ?? 0;
  }, [tokens]);

  const setAmount = useCallback((nextAmount: string) => {
    setAmountState(sanitizeDecimalInput(nextAmount, 6));
  }, []);

  const [liveQuote, setLiveQuote] = useState<PredictQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);

  useEffect(() => {
    if (!visible) {
      setLiveQuote(null);
      setQuoteError(null);
      setIsQuoting(false);
    }
  }, [visible]);

  const parsedAmount = useMemo(() => {
    const val = Number(amount);

    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [amount]);

  const isBelowMinimum = parsedAmount > 0 && parsedAmount < MIN_PREDICTION_ORDER_USDC;
  const hasInsufficientUsdc = parsedAmount > 0 && parsedAmount > usdcBalance;

  const halfPresetAmount = useMemo(
    () => computeQuickFillAmount({ balance: usdcBalance, fraction: 0.5, decimals: 6 }),
    [usdcBalance],
  );

  const maxPresetAmount = useMemo(
    () => computeQuickFillAmount({ balance: usdcBalance, fraction: 1, decimals: 6 }),
    [usdcBalance],
  );

  const activePreset = useMemo<'half' | 'max' | null>(() => {
    if (amount.length === 0 || parsedAmount <= 0) {
      return null;
    }

    if (maxPresetAmount !== '0' && amount === maxPresetAmount) {
      return 'max';
    }

    if (halfPresetAmount !== '0' && amount === halfPresetAmount) {
      return 'half';
    }

    return null;
  }, [amount, halfPresetAmount, maxPresetAmount, parsedAmount]);

  const handlePressHalf = useCallback(() => {
    if (usdcBalance <= 0) {
      return;
    }

    setAmountState(halfPresetAmount === '0' ? '' : halfPresetAmount);
  }, [halfPresetAmount, usdcBalance]);

  const handlePressMax = useCallback(() => {
    if (usdcBalance <= 0) {
      return;
    }

    setAmountState(maxPresetAmount === '0' ? '' : maxPresetAmount);
  }, [maxPresetAmount, usdcBalance]);

  // Fetch real quote from Jupiter Prediction API when amount meets $5 minimum & balance
  useEffect(() => {
    if (!visible || !outcome || parsedAmount < MIN_PREDICTION_ORDER_USDC || hasInsufficientUsdc) {
      setLiveQuote(null);
      setQuoteError(null);
      setIsQuoting(false);

      return;
    }

    let isCancelled = false;
    const targetMarketId = outcome.marketId ?? marketId;

    const side: PredictSide =
      outcome.side ?? (outcome.id === 'no' || outcome.id === 'down' ? 'no' : 'yes');

    const timer = setTimeout(() => {
      setIsQuoting(true);
      setQuoteError(null);

      void predictRepository
        .quoteOrder({
          marketId: targetMarketId,
          side,
          amountUsdc: amount.trim(),
        })
        .then((quote) => {
          if (!isCancelled) {
            setLiveQuote(quote);
            setQuoteError(null);
          }
        })
        .catch((err) => {
          if (!isCancelled) {
            setLiveQuote(null);
            setQuoteError(
              err instanceof Error ? err.message : 'Unable to quote this prediction outcome.',
            );
          }
        })
        .finally(() => {
          if (!isCancelled) {
            setIsQuoting(false);
          }
        });
    }, 250);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [visible, outcome, amount, parsedAmount, marketId, hasInsufficientUsdc]);

  const potentialPayout = useMemo(() => {
    if (!outcome || parsedAmount <= 0 || isBelowMinimum) {
      return '—';
    }

    if (liveQuote) {
      const sharesNum = Number(liveQuote.shares);

      if (Number.isFinite(sharesNum) && sharesNum > 0) {
        return `$${sharesNum.toFixed(2)}`;
      }
    }

    if (quoteError !== null) {
      return '—';
    }

    const prob = outcome.probabilityPercent / 100;

    if (prob <= 0) {
      return '—';
    }

    return `$${(parsedAmount / prob).toFixed(2)}`;
  }, [outcome, parsedAmount, isBelowMinimum, liveQuote, quoteError]);

  const displayShares = useMemo(() => {
    if (liveQuote) {
      const sharesNum = Number(liveQuote.shares);

      return Number.isFinite(sharesNum)
        ? `${sharesNum.toFixed(2)} shares`
        : `${liveQuote.shares} shares`;
    }

    if (!outcome || parsedAmount <= 0 || isBelowMinimum || quoteError !== null) {
      return '—';
    }

    const prob = outcome.probabilityPercent / 100;

    if (prob <= 0) {
      return '—';
    }

    return `~${(parsedAmount / prob).toFixed(2)} shares`;
  }, [liveQuote, outcome, parsedAmount, isBelowMinimum, quoteError]);

  const displayFee = useMemo(() => {
    if (isQuoting) {
      return 'Quoting…';
    }

    if (liveQuote?.feeUsdc !== undefined) {
      return `$${liveQuote.feeUsdc} USDC`;
    }

    return '—';
  }, [isQuoting, liveQuote]);

  const validationMessage = useMemo(() => {
    if (isBelowMinimum) {
      return `Minimum prediction order is $${MIN_PREDICTION_ORDER_USDC} USDC.`;
    }

    if (hasInsufficientUsdc) {
      return `Insufficient USDC balance (available: ${formatTokenBalanceDisplay(usdcBalance, 'USDC')}).`;
    }

    return error ?? quoteError;
  }, [error, hasInsufficientUsdc, isBelowMinimum, quoteError, usdcBalance]);

  const canConfirm =
    outcome !== null &&
    !isSubmitting &&
    !isQuoting &&
    parsedAmount >= MIN_PREDICTION_ORDER_USDC &&
    !hasInsufficientUsdc &&
    outcome.probabilityPercent > 0;

  const handleConfirm = useCallback(() => {
    if (!outcome || !canConfirm) {
      return;
    }

    void onConfirm(outcome, amount);
  }, [outcome, canConfirm, amount, onConfirm]);

  if (!outcome) {
    return null;
  }

  const isNoSide = (outcome.side ?? 'yes') === 'no';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.overlay}>
        <BlurView
          intensity={35}
          tint="dark"
          experimentalBlurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={[styles.sheetContainer, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
          {/* Sheet Handle */}
          <View style={styles.handleRow}>
            <View style={styles.handle} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleGroup}>
              <AppText style={styles.title}>{t('predictUi.placePrediction')}</AppText>
              <AppText style={styles.marketTitleText} numberOfLines={1}>
                {marketTitle}
              </AppText>
            </View>
          </View>

          {/* Selected Outcome Card */}
          <AppSquircle
            borderRadius={18}
            borderSmoothing={1}
            backgroundColor="#252528"
            style={styles.outcomeCard}
          >
            <View style={styles.outcomeCardLeft}>
              <AppText style={styles.outcomeName} numberOfLines={1}>
                {isNoSide ? 'No' : 'Yes'} • {outcome.name}
              </AppText>
              <AppText style={styles.outcomeMeta}>
                Odds {outcome.probabilityPercent}¢ • {outcome.multiplier} payout
              </AppText>
            </View>
            <View
              style={[
                styles.indicatorPill,
                {
                  backgroundColor: isNoSide
                    ? 'rgba(255, 69, 58, 0.16)'
                    : 'rgba(48, 209, 88, 0.16)',
                },
              ]}
            >
              <AppText
                style={[
                  styles.indicatorText,
                  { color: isNoSide ? '#FF453A' : '#30D158' },
                ]}
              >
                {outcome.probabilityPercent}%
              </AppText>
            </View>
          </AppSquircle>

          {/* Amount Input — Live USDC Balance + 50% / MAX (zero static dollar presets) */}
          <View style={styles.amountSection}>
            <View style={styles.amountLabelRow}>
              <AppText style={styles.inputLabel}>
                {`Prediction Amount · Min $${MIN_PREDICTION_ORDER_USDC}`}
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Available balance ${formatTokenBalanceDisplay(usdcBalance, 'USDC')}. Tap to use max`}
                hitSlop={BALANCE_HIT_SLOP}
                onPress={handlePressMax}
                style={({ pressed }) => [pressed && styles.scalePressed]}
              >
                <AppText
                  allowFontScaling={false}
                  style={[
                    styles.balanceText,
                    hasInsufficientUsdc && styles.balanceTextError,
                  ]}
                >
                  {`Balance: ${formatTokenBalanceDisplay(usdcBalance, 'USDC')}`}
                </AppText>
              </Pressable>
            </View>

            <View
              style={[
                styles.inputWrapper,
                (isBelowMinimum || hasInsufficientUsdc) && styles.inputWrapperError,
              ]}
            >
              <AppText style={styles.currencyPrefix}>$</AppText>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                inputMode="decimal"
                autoCorrect={false}
                autoCapitalize="none"
                spellCheck={false}
                maxLength={16}
                placeholder="0"
                placeholderTextColor="rgba(255, 255, 255, 0.28)"
                style={styles.amountInput}
              />
              <View style={styles.inlineRightControls}>
                <AppText style={styles.currencySuffix}>USDC</AppText>
                <View style={styles.presetTray}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Use 50 percent of USDC balance"
                    hitSlop={PRESET_HIT_SLOP}
                    onPress={handlePressHalf}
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
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Use max USDC balance"
                    hitSlop={PRESET_HIT_SLOP}
                    onPress={handlePressMax}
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
                </View>
              </View>
            </View>
          </View>

          {/* Payout Breakdown */}
          <View style={styles.breakdownCard}>
            <View style={styles.breakdownRow}>
              <AppText style={styles.breakdownLabel}>Potential Payout</AppText>
              <AppText style={styles.breakdownValue}>{potentialPayout}</AppText>
            </View>
            <View style={styles.breakdownRow}>
              <AppText style={styles.breakdownLabel}>Expected Shares</AppText>
              <View style={styles.sharesGroup}>
                {isQuoting && <ActivityIndicator size="small" color="rgba(255, 255, 255, 0.5)" />}
                <AppText style={styles.breakdownSubValue}>{displayShares}</AppText>
              </View>
            </View>
            <View style={styles.breakdownRow}>
              <AppText style={styles.breakdownLabel}>Protocol Fee</AppText>
              <AppText style={styles.breakdownSubValue}>{displayFee}</AppText>
            </View>
          </View>

          {validationMessage !== null && (
            <AppText style={styles.errorText}>{validationMessage}</AppText>
          )}

          {/* Confirm Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Confirm prediction for ${outcome.name}`}
            onPress={handleConfirm}
            disabled={!canConfirm}
            style={({ pressed }) => [
              styles.confirmButton,
              !canConfirm && styles.confirmDisabled,
              pressed && canConfirm && styles.scalePressed,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <AppText style={styles.confirmText}>
                {hasInsufficientUsdc
                  ? 'Insufficient USDC balance'
                  : isBelowMinimum
                    ? `Minimum $${MIN_PREDICTION_ORDER_USDC} USDC`
                    : outcome.probabilityPercent <= 0
                      ? 'Market Unavailable'
                      : `Confirm ($${parsedAmount > 0 ? parsedAmount : '0'} USDC)`}
              </AppText>
            )}
          </Pressable>

          <AppText style={styles.footerDisclaimer}>
            Trades sign on-device and execute on-chain.
          </AppText>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheetContainer: {
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  handleRow: {
    alignItems: 'center',
    marginBottom: 12,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  header: {
    marginBottom: 16,
  },
  headerTitleGroup: {
    gap: 2,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: palette.white,
  },
  marketTitleText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  outcomeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    marginBottom: 16,
  },
  outcomeCardLeft: {
    gap: 2,
    flex: 1,
  },
  outcomeName: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: palette.white,
  },
  outcomeMeta: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  indicatorPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  indicatorText: {
    fontFamily: Fonts.displayBold,
    fontSize: 13,
  },
  amountSection: {
    marginBottom: 16,
  },
  amountLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  inputLabel: {
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  balanceText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.58)',
    fontVariant: ['tabular-nums'],
  },
  balanceTextError: {
    color: '#FF6B6E',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252528',
    borderRadius: 16,
    paddingLeft: 14,
    paddingRight: 8,
    height: 56,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  inputWrapperError: {
    borderColor: 'rgba(255, 66, 69, 0.42)',
  },
  currencyPrefix: {
    fontFamily: Fonts.displayBold,
    fontSize: 20,
    color: 'rgba(255, 255, 255, 0.7)',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontFamily: Fonts.displayBold,
    fontSize: 22,
    color: palette.white,
    paddingVertical: 0,
    fontVariant: ['tabular-nums'],
  },
  inlineRightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  currencySuffix: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.48)',
  },
  presetTray: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    padding: 2,
    gap: 3,
  },
  presetPill: {
    height: 32,
    minWidth: 44,
    paddingHorizontal: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  presetPillActive: {
    backgroundColor: 'rgba(255, 66, 69, 0.2)',
  },
  presetText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.82)',
    fontVariant: ['tabular-nums'],
  },
  presetMaxText: {
    fontFamily: Fonts.semibold,
    letterSpacing: 0.3,
  },
  presetTextActive: {
    color: '#FF6B6E',
  },
  breakdownCard: {
    backgroundColor: '#252528',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownLabel: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  breakdownValue: {
    fontFamily: Fonts.displayBold,
    fontSize: 17,
    color: '#22C55E',
  },
  sharesGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  breakdownSubValue: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: '#EF4444',
    marginBottom: 10,
    textAlign: 'center',
  },
  confirmButton: {
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FF4245',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  confirmDisabled: {
    opacity: 0.45,
  },
  scalePressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  confirmText: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  footerDisclaimer: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: 'rgba(255, 255, 255, 0.45)',
    textAlign: 'center',
    marginTop: 12,
  },
});
