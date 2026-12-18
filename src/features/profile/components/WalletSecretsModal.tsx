import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/design/components/AppButton';
import { AppPinInput } from '@/design/components/AppPinInput';
import { AppPinKeypad } from '@/design/components/AppPinKeypad';
import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { vaultService, VaultLockoutError } from '@/services/vault';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import { useSecureScreen } from '@/shared/hooks/useSecureScreen';

export type WalletSecretViewMode = 'mnemonic' | 'privateKey';

type WalletSecretsModalProps = {
  visible: boolean;
  mode: WalletSecretViewMode | null;
  onClose: () => void;
};

const CLIPBOARD_CLEAR_DELAY_MS = 45_000;

export const WalletSecretsModal = memo(function WalletSecretsModal({
  visible,
  mode,
  onClose,
}: WalletSecretsModalProps) {
  // Enforce Android FLAG_SECURE + Recents blanking strictly while this modal is open.
  useSecureScreen(visible);

  const insets = useSafeAreaInsets();
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [showPinEntry, setShowPinEntry] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const copiedSecretRef = useRef<string | null>(null);
  const clipboardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isSeekerManaged = walletAccountService.isSeekerConnectMode();
  const hasBiometrics = vaultService.hasHardwareBiometricGate();

  const resetLocalState = useCallback(() => {
    setRevealedSecret(null);
    setShowPinEntry(false);
    setPinInput('');
    setIsAuthenticating(false);
    setErrorMessage(null);
    setCopied(false);

    if (copiedResetTimerRef.current !== null) {
      clearTimeout(copiedResetTimerRef.current);
      copiedResetTimerRef.current = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    resetLocalState();
    onClose();
  }, [onClose, resetLocalState]);

  useEffect(() => {
    if (!visible) {
      resetLocalState();

      return undefined;
    }

    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') {
        resetLocalState();
        onClose();
      }
    });

    return () => {
      sub.remove();
    };
  }, [onClose, resetLocalState, visible]);

  useEffect(
    () => () => {
      if (clipboardTimerRef.current !== null) {
        clearTimeout(clipboardTimerRef.current);
      }

      if (copiedResetTimerRef.current !== null) {
        clearTimeout(copiedResetTimerRef.current);
      }
    },
    [],
  );

  const loadSecretWithUnlockedVault = useCallback(
    async (pinOverride?: string) => {
      if (mode === 'mnemonic') {
        const phrase = await vaultService.getMnemonic(pinOverride);

        if (!phrase) {
          setErrorMessage(
            pinOverride !== undefined
              ? 'Incorrect PIN or this wallet was imported via private key without a recovery phrase.'
              : 'This wallet does not have a recovery phrase backup (imported via private key).',
          );

          return;
        }

        setRevealedSecret(phrase);

        return;
      }

      if (mode === 'privateKey') {
        const keyBase58 = await vaultService.exportActivePrivateKeyBase58(pinOverride);

        if (!keyBase58) {
          setErrorMessage(
            pinOverride !== undefined
              ? 'Incorrect PIN. Unable to unlock wallet.'
              : 'Unable to export private key from vault.',
          );

          return;
        }

        setRevealedSecret(keyBase58);
      }
    },
    [mode],
  );

  const handleBiometricReveal = useCallback(async () => {
    if (isAuthenticating || mode === null) {
      return;
    }

    setIsAuthenticating(true);
    setErrorMessage(null);

    try {
      const unlocked = await vaultService.unlockWithBiometric(
        mode === 'mnemonic' ? 'Authenticate to view recovery phrase' : 'Authenticate to view private key',
        'Use PIN',
      );

      if (!unlocked) {
        setShowPinEntry(true);
        setErrorMessage('Biometric verification did not succeed. Enter your PIN to continue.');

        return;
      }

      await loadSecretWithUnlockedVault();
    } catch (cause) {
      if (cause instanceof VaultLockoutError) {
        setErrorMessage(cause.message);
      } else {
        setShowPinEntry(true);
        setErrorMessage('Enter your PIN to view your wallet secret.');
      }
    } finally {
      setIsAuthenticating(false);
    }
  }, [isAuthenticating, loadSecretWithUnlockedVault, mode]);

  const PIN_LENGTH = 4;

  const verifyPin = useCallback(
    async (candidatePin: string) => {
      if (candidatePin.length < PIN_LENGTH || isAuthenticating || mode === null) {
        return;
      }

      setIsAuthenticating(true);
      setErrorMessage(null);

      try {
        const unlocked = await vaultService.unlock(candidatePin);

        if (!unlocked) {
          setPinInput('');
          setErrorMessage('Incorrect PIN. Please try again.');

          return;
        }

        await loadSecretWithUnlockedVault(candidatePin);
        setPinInput('');
      } catch (cause) {
        setPinInput('');

        if (cause instanceof VaultLockoutError) {
          setErrorMessage(cause.message);
        } else {
          setErrorMessage(
            cause instanceof Error ? cause.message : 'Unable to verify PIN right now.',
          );
        }
      } finally {
        setIsAuthenticating(false);
      }
    },
    [isAuthenticating, loadSecretWithUnlockedVault, mode],
  );

  const handlePinDigit = useCallback(
    (digit: string) => {
      if (isAuthenticating || pinInput.length >= PIN_LENGTH) {
        return;
      }

      setErrorMessage(null);
      const nextPin = `${pinInput}${digit}`;
      setPinInput(nextPin);

      if (nextPin.length === PIN_LENGTH) {
        void verifyPin(nextPin);
      }
    },
    [isAuthenticating, pinInput, verifyPin],
  );

  const handlePinBackspace = useCallback(() => {
    if (isAuthenticating || pinInput.length === 0) {
      return;
    }

    setErrorMessage(null);
    setPinInput((prev) => prev.slice(0, -1));
  }, [isAuthenticating, pinInput.length]);

  const handleCopy = useCallback(async () => {
    if (!revealedSecret) {
      return;
    }

    await Clipboard.setStringAsync(revealedSecret);
    copiedSecretRef.current = revealedSecret;
    setCopied(true);

    if (copiedResetTimerRef.current !== null) {
      clearTimeout(copiedResetTimerRef.current);
    }

    copiedResetTimerRef.current = setTimeout(() => {
      setCopied(false);
    }, 2500);

    if (clipboardTimerRef.current !== null) {
      clearTimeout(clipboardTimerRef.current);
    }

    clipboardTimerRef.current = setTimeout(() => {
      void Clipboard.getStringAsync()
        .then((current) => {
          if (copiedSecretRef.current && current === copiedSecretRef.current) {
            return Clipboard.setStringAsync('');
          }

          return undefined;
        })
        .catch(() => {
          // Best-effort clipboard wipe.
        })
        .finally(() => {
          copiedSecretRef.current = null;
        });
    }, CLIPBOARD_CLEAR_DELAY_MS);
  }, [revealedSecret]);

  const words = useMemo(() => {
    if (mode !== 'mnemonic' || !revealedSecret) {
      return [];
    }

    return revealedSecret.trim().split(/\s+/u).filter(Boolean);
  }, [mode, revealedSecret]);

  const title = mode === 'mnemonic' ? 'Recovery Phrase' : 'Private Key';

  return (
    <Modal
      animationType="slide"
      hardwareAccelerated
      onRequestClose={handleClose}
      statusBarTranslucent
      transparent
      visible={visible && mode !== null}
    >
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="Close security dialog" onPress={handleClose} style={styles.scrim} />

        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) + 12 }]}>
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View style={styles.shieldBadge}>
                <Ionicons color={palette.brandRed} name="shield-checkmark" size={18} />
              </View>
              <AppText style={styles.title}>{title}</AppText>
            </View>

            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              onPress={handleClose}
              style={styles.closeBtn}
            >
              <Ionicons color="#FFFFFF" name="close" size={20} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <AppSquircle
              backgroundColor="rgba(255, 66, 69, 0.10)"
              borderColor="rgba(255, 66, 69, 0.28)"
              borderRadius={16}
              borderSmoothing={1}
              borderWidth={1}
              style={styles.warningCard}
            >
              <Ionicons color="#FF6B6B" name="warning-outline" size={18} />
              <AppText style={styles.warningText}>
                Never share your {mode === 'mnemonic' ? 'recovery phrase' : 'private key'} or enter it on untrusted sites. Screenshots and screen recording are disabled on this view.
              </AppText>
            </AppSquircle>

            {isSeekerManaged ? (
              <AppSquircle
                backgroundColor="#252525"
                borderRadius={18}
                borderSmoothing={1}
                style={styles.cardBox}
              >
                <AppText style={styles.infoTitle}>Managed by Solana Seeker Seed Vault</AppText>
                <AppText style={styles.infoBody}>
                  Your active wallet keys live inside your Seeker hardware Seed Vault and never leave the secure enclave.
                </AppText>
              </AppSquircle>
            ) : revealedSecret === null ? (
              <View style={styles.authGate}>
                {errorMessage ? (
                  <AppText style={styles.errorText}>{errorMessage}</AppText>
                ) : null}

                {hasBiometrics && !showPinEntry ? (
                  <>
                    <AppButton
                      label={isAuthenticating ? 'Verifying…' : `Reveal ${title} with Biometrics`}
                      loading={isAuthenticating}
                      onPress={() => {
                        void handleBiometricReveal();
                      }}
                    />

                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setErrorMessage(null);
                        setShowPinEntry(true);
                      }}
                      style={styles.secondaryLinkBtn}
                    >
                      <AppText style={styles.secondaryLinkText}>Enter PIN instead</AppText>
                    </Pressable>
                  </>
                ) : (
                  <View style={styles.pinBox}>
                    <AppText style={styles.pinLabel}>Enter your wallet PIN</AppText>

                    <View style={styles.pinDotsWrap}>
                      <AppPinInput value={pinInput} length={PIN_LENGTH} error={errorMessage} />
                    </View>

                    {isAuthenticating ? (
                      <ActivityIndicator color={palette.brandRed} size="small" />
                    ) : null}

                    <AppPinKeypad
                      onDigit={handlePinDigit}
                      onBackspace={handlePinBackspace}
                      onBiometric={
                        hasBiometrics
                          ? () => {
                              void handleBiometricReveal();
                            }
                          : undefined
                      }
                    />
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.revealedSection}>
                {mode === 'mnemonic' ? (
                  <View style={styles.wordsGrid}>
                    {words.map((word, index) => (
                      <AppSquircle
                        backgroundColor="#252525"
                        borderRadius={12}
                        borderSmoothing={1}
                        key={`${index + 1}-${word}`}
                        style={styles.wordPill}
                      >
                        <AppText style={styles.wordIndex}>{index + 1}.</AppText>
                        <AppText style={styles.wordText}>{word}</AppText>
                      </AppSquircle>
                    ))}
                  </View>
                ) : (
                  <AppSquircle
                    backgroundColor="#252525"
                    borderColor="rgba(255, 255, 255, 0.08)"
                    borderRadius={16}
                    borderSmoothing={1}
                    borderWidth={1}
                    style={styles.keyBox}
                  >
                    <AppText style={styles.keyLabel}>Base58 Solana Secret Key</AppText>
                    <AppText selectable={false} style={styles.keyValue}>
                      {revealedSecret}
                    </AppText>
                  </AppSquircle>
                )}

                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void handleCopy();
                  }}
                  style={styles.copyBtn}
                >
                  <Ionicons
                    color="#FFFFFF"
                    name={copied ? 'checkmark-circle' : 'copy-outline'}
                    size={18}
                  />
                  <AppText style={styles.copyText}>
                    {copied ? 'Copied (auto-clears in 45s)' : `Copy ${title}`}
                  </AppText>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  scrim: {
    flex: 1,
  },
  sheet: {
    backgroundColor: '#1E1E1E',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: '85%',
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shieldBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 66, 69, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.semibold,
    fontSize: 18,
    color: palette.white,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    marginBottom: 16,
  },
  warningText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#FFC7C7',
  },
  cardBox: {
    padding: 16,
    gap: 8,
  },
  infoTitle: {
    fontFamily: Fonts.semibold,
    fontSize: 15,
    color: palette.white,
  },
  infoBody: {
    fontFamily: Fonts.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  authGate: {
    gap: 12,
    paddingBottom: 8,
  },
  secondaryLinkBtn: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  secondaryLinkText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  pinBox: {
    alignItems: 'center',
    gap: 16,
    paddingTop: 4,
  },
  pinLabel: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.78)',
    textAlign: 'center',
  },
  pinDotsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: '#FF6B6B',
  },
  revealedSection: {
    gap: 14,
    paddingBottom: 8,
  },
  wordsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  wordPill: {
    width: '31.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  wordIndex: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  wordText: {
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    color: palette.white,
    flexShrink: 1,
  },
  keyBox: {
    padding: 14,
    gap: 8,
  },
  keyLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  keyValue: {
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    lineHeight: 20,
    color: palette.white,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2A2A2E',
    borderRadius: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  copyText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: palette.white,
  },
});
