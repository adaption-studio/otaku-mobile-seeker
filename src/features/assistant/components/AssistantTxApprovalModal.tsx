import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { ScreenSecurityService } from '@/services/security/screenSecurity';
import type { DecodedTransactionSummary } from '@/services/tx-firewall/txFirewallTypes';
import { walletAccountService } from '@/services/wallet/walletAccountService';

const COOLDOWN_MS = 1_500;

type AssistantTxApprovalModalProps = {
  visible: boolean;
  summary: DecodedTransactionSummary | null;
  isApproving: boolean;
  errorMessage: string | null;
  onApprove: (pinOverride?: string) => void;
  onDismiss: () => void;
};

function formatSolAmount(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount > 0 ? '+' : amount < 0 ? '-' : '';

  if (abs === 0) {
    return '0 SOL';
  }

  return `${sign}${abs.toFixed(abs >= 1 ? 4 : 6)} SOL`;
}

function shortAddress(address: string): string {
  if (address.length <= 12) {
    return address;
  }

  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/**
 * Deterministic, FLAG_SECURE-protected Assistant transaction approval sheet.
 *
 * Security invariants:
 * - Acquires Android `FLAG_SECURE` via `ScreenSecurityService` while mounted.
 * - Renders ONLY locally decoded & simulated on-chain data (never LLM prose).
 * - Enforces a 1.5s anti-reflex cooldown before the Approve CTA activates.
 * - Requires fresh per-transaction Biometric (or manual PIN fallback) at approval time.
 */
export const AssistantTxApprovalModal = memo(function AssistantTxApprovalModal({
  visible,
  summary,
  isApproving,
  errorMessage,
  onApprove,
  onDismiss,
}: AssistantTxApprovalModalProps) {
  const insets = useSafeAreaInsets();
  const [cooldownReady, setCooldownReady] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [showPinFallback, setShowPinFallback] = useState(false);
  const [pinInput, setPinInput] = useState('');

  useEffect(() => {
    if (!visible) {
      return undefined;
    }

    const releaseSecureWindow = ScreenSecurityService.acquire();

    return () => {
      releaseSecureWindow();
    };
  }, [visible]);

  useEffect(() => {
    if (!visible || summary === null) {
      setCooldownReady(false);
      setShowPinFallback(false);
      setPinInput('');

      return undefined;
    }

    setCooldownReady(false);
    setShowPinFallback(false);
    setPinInput('');

    const cooldownTimer = setTimeout(() => {
      setCooldownReady(true);
    }, COOLDOWN_MS);

    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((summary.expiresAtMs - Date.now()) / 1_000));

      setSecondsLeft(remaining);
    };

    updateRemaining();
    const tickTimer = setInterval(updateRemaining, 1_000);

    return () => {
      clearTimeout(cooldownTimer);
      clearInterval(tickTimer);
    };
  }, [visible, summary]);

  const handleBiometricPress = useCallback(() => {
    if (!cooldownReady || isApproving || secondsLeft <= 0) {
      return;
    }

    onApprove(undefined);
  }, [cooldownReady, isApproving, secondsLeft, onApprove]);

  const handlePinSubmit = useCallback(() => {
    const trimmed = pinInput.trim();

    if (!cooldownReady || isApproving || secondsLeft <= 0 || trimmed.length < 4) {
      return;
    }

    onApprove(trimmed);
  }, [cooldownReady, isApproving, secondsLeft, pinInput, onApprove]);

  if (summary === null) {
    return null;
  }

  const isSeekerSigner = walletAccountService.isSeekerConnectMode();
  const isExpired = secondsLeft <= 0;
  const canApprove = cooldownReady && !isApproving && !isExpired && summary.simulationSuccess;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onDismiss}>
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reject and close transaction review"
          onPress={onDismiss}
          style={StyleSheet.absoluteFill}
        />

        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <View style={styles.shieldBadge}>
              <Ionicons name="shield-checkmark" size={18} color="#35E066" />
            </View>
            <View style={styles.headerTextCol}>
              <AppText style={styles.title}>Verify Transaction</AppText>
              <AppText style={styles.subtitle}>
                Decoded locally from on-chain simulation
              </AppText>
            </View>
            <View style={styles.ttlPill}>
              <AppText style={[styles.ttlText, isExpired && styles.ttlExpired]}>
                {isExpired ? 'Expired' : `${secondsLeft}s`}
              </AppText>
            </View>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Simulation Status Banner */}
            <View
              style={[
                styles.statusCard,
                summary.simulationSuccess ? styles.statusSuccess : styles.statusFailed,
              ]}
            >
              <Ionicons
                name={summary.simulationSuccess ? 'checkmark-circle' : 'alert-circle'}
                size={18}
                color={summary.simulationSuccess ? '#35E066' : '#FF383C'}
              />
              <AppText style={styles.statusText}>
                {summary.simulationSuccess
                  ? 'Firewall & on-chain simulation passed'
                  : (summary.simulationError ?? 'On-chain simulation failed')}
              </AppText>
            </View>

            {/* Balance Changes */}
            <View style={styles.detailCard}>
              <AppText style={styles.sectionLabel}>Simulated Balance Changes</AppText>

              <View style={styles.detailRow}>
                <AppText style={styles.detailKey}>SOL Change</AppText>
                <AppText
                  style={[
                    styles.detailValue,
                    summary.solChange > 0
                      ? styles.positiveText
                      : summary.solChange < 0
                        ? styles.negativeText
                        : undefined,
                  ]}
                >
                  {formatSolAmount(summary.solChange)}
                </AppText>
              </View>

              {summary.tokenDeltas.map((delta) => (
                <View key={`${delta.mint}-${delta.direction}`} style={styles.detailRow}>
                  <AppText style={styles.detailKey}>Token ({shortAddress(delta.mint)})</AppText>
                  <AppText
                    style={[
                      styles.detailValue,
                      delta.direction === 'received' ? styles.positiveText : styles.negativeText,
                    ]}
                  >
                    {delta.direction === 'received' ? '+' : '-'}
                    {delta.amount.toFixed(Math.min(6, Math.max(2, delta.decimals)))}
                  </AppText>
                </View>
              ))}

              <View style={styles.divider} />

              <View style={styles.detailRow}>
                <AppText style={styles.detailKey}>Network Fee</AppText>
                <AppText style={styles.detailValue}>
                  ~{summary.estimatedFeeSol.toFixed(6)} SOL
                </AppText>
              </View>

              <View style={styles.detailRow}>
                <AppText style={styles.detailKey}>Verified Programs</AppText>
                <AppText style={styles.detailValue}>{summary.programIds.length}</AppText>
              </View>

              <View style={styles.detailRow}>
                <AppText style={styles.detailKey}>Tx SHA-256 Digest</AppText>
                <AppText style={styles.digestValue}>{summary.shortDigest}</AppText>
              </View>
            </View>

            {errorMessage ? (
              <View style={styles.errorBanner}>
                <AppText style={styles.errorText}>{errorMessage}</AppText>
              </View>
            ) : null}

            {showPinFallback ? (
              <View style={styles.pinBox}>
                <AppText style={styles.pinLabel}>Enter Wallet PIN to Sign</AppText>
                <TextInput
                  value={pinInput}
                  onChangeText={setPinInput}
                  secureTextEntry
                  keyboardType="number-pad"
                  maxLength={12}
                  placeholder="••••••"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  style={styles.pinInput}
                />
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.actionsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reject transaction"
              onPress={onDismiss}
              style={({ pressed }) => [styles.rejectBtn, pressed && styles.pressed]}
            >
              <AppText style={styles.rejectText}>Reject</AppText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Approve transaction"
              disabled={!canApprove}
              onPress={showPinFallback ? handlePinSubmit : handleBiometricPress}
              style={({ pressed }) => [
                styles.approveBtn,
                !canApprove && styles.approveDisabled,
                pressed && styles.pressed,
              ]}
            >
              {isApproving ? (
                <ActivityIndicator size="small" color="#0A0A0B" />
              ) : (
                <AppText style={styles.approveText}>
                  {!cooldownReady
                    ? 'Reviewing…'
                    : showPinFallback
                      ? 'Confirm with PIN'
                      : isSeekerSigner
                        ? 'Approve with Seeker'
                        : 'Approve'}
                </AppText>
              )}
            </Pressable>
          </View>

          {!showPinFallback && !isSeekerSigner ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowPinFallback(true)}
              style={styles.pinToggleBtn}
            >
              <AppText style={styles.pinToggleText}>Use Wallet PIN instead</AppText>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#151619',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '82%',
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  shieldBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(53, 224, 102, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: Fonts.semibold,
    fontSize: 17,
    lineHeight: 22,
    color: palette.white,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  ttlPill: {
    backgroundColor: '#23252A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  ttlText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  ttlExpired: {
    color: '#FF383C',
  },
  bodyScroll: {
    maxHeight: 340,
  },
  bodyContent: {
    gap: 12,
    paddingBottom: 12,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
  },
  statusSuccess: {
    backgroundColor: 'rgba(53, 224, 102, 0.10)',
  },
  statusFailed: {
    backgroundColor: 'rgba(255, 56, 60, 0.14)',
  },
  statusText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: palette.white,
  },
  detailCard: {
    backgroundColor: '#1E2025',
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.45)',
    marginBottom: 2,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailKey: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.62)',
  },
  detailValue: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    color: palette.white,
  },
  digestValue: {
    fontFamily: Fonts.mono,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.75)',
  },
  positiveText: {
    color: '#35E066',
  },
  negativeText: {
    color: '#FF4B4B',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginVertical: 2,
  },
  errorBanner: {
    backgroundColor: 'rgba(255, 56, 60, 0.14)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#FF6B6B',
  },
  pinBox: {
    backgroundColor: '#1E2025',
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  pinLabel: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  pinInput: {
    backgroundColor: '#141518',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    letterSpacing: 4,
    color: palette.white,
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  rejectBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#24262B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectText: {
    fontFamily: Fonts.semibold,
    fontSize: 15,
    color: palette.white,
  },
  approveBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  approveDisabled: {
    opacity: 0.4,
  },
  approveText: {
    fontFamily: Fonts.semibold,
    fontSize: 15,
    color: '#0A0A0B',
  },
  pinToggleBtn: {
    alignSelf: 'center',
    paddingTop: 12,
    paddingBottom: 2,
  },
  pinToggleText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
