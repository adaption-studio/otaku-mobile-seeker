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
import { sanitizeDecimalInput } from '@/features/swap/domain/swapHelpers';
import type { PredictQuote, PredictSide } from '@/services/prediction/predictionApi';
import { useTranslation } from '@/shared/hooks/useTranslation';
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

const QUICK_AMOUNTS = ['20', '50', '100', '250'];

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
  const [amount, setAmountState] = useState('20');

  const setAmount = useCallback((nextAmount: string) => {
    setAmountState(sanitizeDecimalInput(nextAmount, 6));
  }, []);

  const [liveQuote, setLiveQuote] = useState<PredictQuote | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);

  const parsedAmount = useMemo(() => {
    const val = Number(amount);

    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [amount]);

  // Fetch real quote from Panta API when amount or outcome changes
  useEffect(() => {
    if (!visible || !outcome || parsedAmount <= 0) {
      setLiveQuote(null);

      return;
    }

    let isCancelled = false;
    const targetMarketId = outcome.marketId ?? marketId;

    const side: PredictSide =
      outcome.side ?? (outcome.id === 'no' || outcome.id === 'down' ? 'no' : 'yes');

    const timer = setTimeout(() => {
      setIsQuoting(true);

      void predictRepository
        .quoteOrder({
          marketId: targetMarketId,
          side,
          amountUsdc: amount.trim(),
        })
        .then((quote) => {
          if (!isCancelled) {
            setLiveQuote(quote);
          }
        })
        .catch(() => {
          if (!isCancelled) {
            setLiveQuote(null);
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
  }, [visible, outcome, amount, parsedAmount, marketId]);

  const potentialPayout = useMemo(() => {
    if (!outcome || parsedAmount === 0) {
      return '0.00';
    }

    if (liveQuote) {
      const sharesNum = Number(liveQuote.shares);

      if (Number.isFinite(sharesNum) && sharesNum > 0) {
        return sharesNum.toFixed(2);
      }
    }

    const multiplierNum = Number(outcome.multiplier.replace('x', ''));

    if (Number.isFinite(multiplierNum) && multiplierNum > 0) {
      return (parsedAmount * multiplierNum).toFixed(2);
    }

    const prob = outcome.probabilityPercent / 100;

    return (parsedAmount / (prob || 0.5)).toFixed(2);
  }, [outcome, parsedAmount, liveQuote]);

  const displayShares = useMemo(() => {
    if (liveQuote) {
      return `${liveQuote.shares} shares`;
    }

    if (!outcome || parsedAmount === 0) {
      return '0.0 shares';
    }

    const prob = outcome.probabilityPercent / 100 || 0.5;

    return `${(parsedAmount / prob).toFixed(1)} shares`;
  }, [liveQuote, outcome, parsedAmount]);

  const displayFee = useMemo(() => {
    if (liveQuote?.feeUsdc) {
      return `$${liveQuote.feeUsdc} USDC`;
    }

    return '0.05 USDC';
  }, [liveQuote]);

  const handleConfirm = useCallback(() => {
    if (!outcome || parsedAmount <= 0) {
      return;
    }

    void onConfirm(outcome, amount);
  }, [outcome, parsedAmount, amount, onConfirm]);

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

          {/* Amount Input */}
          <View style={styles.amountSection}>
            <AppText style={styles.inputLabel}>Prediction Amount</AppText>
            <View style={styles.inputWrapper}>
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
                placeholderTextColor="rgba(255, 255, 255, 0.3)"
                style={styles.amountInput}
              />
              <AppText style={styles.currencySuffix}>USDC</AppText>
            </View>

            {/* Quick Amount Chips */}
            <View style={styles.quickChipsRow}>
              {QUICK_AMOUNTS.map((q) => {
                const isSelected = amount === q;

                return (
                  <Pressable
                    key={q}
                    accessibilityRole="button"
                    accessibilityLabel={`Set amount to ${q} dollars`}
                    onPress={() => setAmount(q)}
                    style={[styles.quickChip, isSelected && styles.quickChipActive]}
                  >
                    <AppText style={[styles.quickChipText, isSelected && styles.quickChipTextActive]}>
                      ${q}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Payout Breakdown */}
          <View style={styles.breakdownCard}>
            <View style={styles.breakdownRow}>
              <AppText style={styles.breakdownLabel}>Potential Payout</AppText>
              <AppText style={styles.breakdownValue}>${potentialPayout}</AppText>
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

          {error && <AppText style={styles.errorText}>{error}</AppText>}

          {/* Confirm Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Confirm prediction for ${outcome.name}`}
            onPress={handleConfirm}
            disabled={isSubmitting || parsedAmount <= 0}
            style={({ pressed }) => [
              styles.confirmButton,
              (isSubmitting || parsedAmount <= 0) && styles.confirmDisabled,
              pressed && styles.confirmPressed,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <AppText style={styles.confirmText}>
                Confirm (${parsedAmount > 0 ? parsedAmount : '0'} USDC)
              </AppText>
            )}
          </Pressable>

          <AppText style={styles.footerDisclaimer}>
            Trades sign on-device and execute via Jupiter Prediction Markets.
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
  inputLabel: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252528',
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 56,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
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
  },
  currencySuffix: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  quickChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  quickChip: {
    flex: 1,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#252528',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  quickChipActive: {
    backgroundColor: 'rgba(255, 66, 69, 0.18)',
    borderColor: '#FF4245',
  },
  quickChipText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  quickChipTextActive: {
    color: '#FF4245',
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
    opacity: 0.4,
  },
  confirmPressed: {
    opacity: 0.85,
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
