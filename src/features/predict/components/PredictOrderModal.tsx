import { Ionicons } from '@expo/vector-icons';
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
import type { PredictQuote, PredictSide } from '@/services/prediction/predictionApi';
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

const QUICK_AMOUNTS = ['5', '10', '25', '50', '100'];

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
  const insets = useSafeAreaInsets();
  const [amount, setAmount] = useState('10');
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
    const side: PredictSide = outcome.id === 'no' || outcome.id === 'down' ? 'no' : 'yes';

    const timer = setTimeout(() => {
      setIsQuoting(true);

      void predictRepository
        .quoteOrder({
          marketId,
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

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={[styles.sheetContainer, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
          {/* Sheet Handle */}
          <View style={styles.handleRow}>
            <View style={styles.handle} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleGroup}>
              <AppText style={styles.title}>Place Prediction</AppText>
              <AppText style={styles.marketTitleText} numberOfLines={1}>
                {marketTitle}
              </AppText>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close sheet"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={20} color="rgba(255, 255, 255, 0.7)" />
            </Pressable>
          </View>

          {/* Selected Outcome Card */}
          <AppSquircle
            borderRadius={16}
            borderSmoothing={1}
            backgroundColor="#222226"
            style={styles.outcomeCard}
          >
            <View style={styles.outcomeCardLeft}>
              <AppText style={styles.outcomeName}>{outcome.name}</AppText>
              <AppText style={styles.outcomeMeta}>
                {outcome.probabilityPercent}% probability • {outcome.multiplier} payout
              </AppText>
            </View>
            <View style={[styles.indicatorPill, { backgroundColor: outcome.color }]}>
              <AppText style={styles.indicatorText}>{outcome.probabilityPercent}%</AppText>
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
              <ActivityIndicator color="#000000" />
            ) : (
              <AppText style={styles.confirmText}>
                Confirm Prediction (${parsedAmount > 0 ? parsedAmount : '0'} USDC)
              </AppText>
            )}
          </Pressable>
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
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  sheetContainer: {
    backgroundColor: '#161618',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  headerTitleGroup: {
    flex: 1,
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
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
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
    color: '#000000',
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
    backgroundColor: '#222226',
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 56,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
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
    backgroundColor: '#222226',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  quickChipActive: {
    backgroundColor: '#FFFFFF',
  },
  quickChipText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  quickChipTextActive: {
    color: '#000000',
  },
  breakdownCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    marginBottom: 16,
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
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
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
    color: '#000000',
  },
});
