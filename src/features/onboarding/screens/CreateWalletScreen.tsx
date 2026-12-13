import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Layout,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSkeleton } from '@/design/components/AppSkeleton';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { generateBip39Mnemonic } from '@/services/wallet/solanaKeyDerivation';
import { useSecureScreen } from '@/shared/hooks/useSecureScreen';
import { onboardingSession } from '../data/onboardingSession';
import { OnboardingCopy } from '../domain/onboardingCopy';

const CLIPBOARD_CLEAR_DELAY_MS = 45_000;

function FeatureItem({ text }: { text: string }) {
  return (
    <View style={styles.featureItem}>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

function SkeletonPill() {
  return (
    <View style={styles.skeletonWrapper}>
      <AppSkeleton
        isLoading
        layout={[{ width: '100%', height: 36, borderRadius: 12 }]}
        containerStyle={styles.skeletonContainer}
        boneColor="rgba(255, 250, 242, 0.08)"
        highlightColor="rgba(255, 250, 242, 0.22)"
        animationType="pulse"
      />
    </View>
  );
}

export const CreateWalletScreen = memo(function CreateWalletScreen() {
  useSecureScreen(true);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [seedPhrase, setSeedPhrase] = useState<string[]>([]);
  const [isCopied, setIsCopied] = useState(false);
  const copyProgress = useSharedValue(0);
  const clipboardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedPhraseRef = useRef<string | null>(null);

  const scrubClipboard = useCallback(async () => {
    if (clipboardTimerRef.current !== null) {
      clearTimeout(clipboardTimerRef.current);
      clipboardTimerRef.current = null;
    }

    const copiedPhrase = copiedPhraseRef.current;

    if (copiedPhrase === null) {
      return;
    }

    copiedPhraseRef.current = null;

    try {
      const current = await Clipboard.getStringAsync();

      if (current === copiedPhrase) {
        await Clipboard.setStringAsync('');
      }
    } catch (err: unknown) {
      console.warn(
        '[CreateWallet] Failed to inspect clipboard before scrub; clearing unconditionally:',
        err instanceof Error ? err.message : String(err)
      );
      await Clipboard.setStringAsync('');
    }
  }, []);

  useEffect(() => {
    return () => {
      if (copiedResetTimerRef.current !== null) {
        clearTimeout(copiedResetTimerRef.current);
      }

      void scrubClipboard();
    };
  }, [scrubClipboard]);

  const generateMnemonicPhrase = useCallback(() => {
    setIsGenerating(true);
    setGenerationError(null);

    const runGeneration = () => {
      try {
        const mnemonic = generateBip39Mnemonic(128);
        setSeedPhrase(mnemonic.split(' '));
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('[CreateWallet] Failed to generate BIP-39 mnemonic phrase:', message);
        setGenerationError('Failed to generate cryptographic recovery phrase. Please try again.');
        setSeedPhrase([]);
      } finally {
        setIsGenerating(false);
      }
    };

    if (typeof requestIdleCallback !== 'undefined') {
      requestIdleCallback(runGeneration);
    } else {
      setTimeout(runGeneration, 50);
    }
  }, []);

  useEffect(() => {
    if (seedPhrase.length === 0 && !generationError && !isGenerating) {
      generateMnemonicPhrase();
    }
  }, [seedPhrase.length, generationError, isGenerating, generateMnemonicPhrase]);

  const handleCopy = useCallback(async () => {
    if (seedPhrase.length === 0) return;

    const phrase = seedPhrase.join(' ');

    try {
      await Clipboard.setStringAsync(phrase);
      copiedPhraseRef.current = phrase;
      setIsCopied(true);
      copyProgress.value = withTiming(1, { duration: 300 });

      if (copiedResetTimerRef.current !== null) {
        clearTimeout(copiedResetTimerRef.current);
      }

      copiedResetTimerRef.current = setTimeout(() => {
        setIsCopied(false);
        copyProgress.value = withTiming(0, { duration: 300 });
      }, 2000);

      if (clipboardTimerRef.current !== null) {
        clearTimeout(clipboardTimerRef.current);
      }

      clipboardTimerRef.current = setTimeout(() => {
        void scrubClipboard();
      }, CLIPBOARD_CLEAR_DELAY_MS);
    } catch (err: unknown) {
      console.error(
        '[CreateWallet] Failed to copy seed phrase to clipboard:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }, [copyProgress, scrubClipboard, seedPhrase]);

  const handleContinue = useCallback(() => {
    if (seedPhrase.length === 0) {
      console.error('[CreateWallet] Attempted to continue without generated recovery phrase');
      throw new Error('[CreateWallet] Cannot continue: Recovery phrase has not been generated.');
    }

    void scrubClipboard();

    // Hold the keyring in memory only. It is encrypted into the
    // vault at the PIN step — never written to disk in the clear.
    onboardingSession.setPendingKeyring({
      type: 'HD Key Tree',
      data: {
        mnemonic: seedPhrase.join(' '),
        numberOfAccounts: 1,
        hdPath: "m/44'/501'/0'/0'",
      },
    });

    router.push('/(auth)/referral');
  }, [scrubClipboard, seedPhrase]);

  const copyRingStyle = useAnimatedStyle(() => {
    return {
      backgroundColor: interpolateColor(copyProgress.value, [0, 1], ['#383838', '#4ADE80']),
    };
  });

  const copyFillStyle = useAnimatedStyle(() => {
    return {
      backgroundColor: interpolateColor(
        copyProgress.value,
        [0, 1],
        [palette.surfaceElevated, '#1C2A21']
      ),
    };
  });

  const copyTextStyle = useAnimatedStyle(() => {
    return {
      color: interpolateColor(copyProgress.value, [0, 1], [palette.sand, '#4ADE80']),
    };
  });

  const canContinue = !isGenerating && seedPhrase.length > 0 && !generationError;

  return (
    <AppScreen style={styles.container}>
      <View style={styles.content}>
        {/* Header Section */}
        <Animated.View layout={Layout.duration(300)} style={styles.headerContainer}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>{OnboardingCopy.create.title}</Text>
          </View>

          <View style={styles.featuresList}>
            <View style={styles.featureContainer}>
              {OnboardingCopy.create.features.map((text) => (
                <FeatureItem key={text} text={text} />
              ))}
            </View>
          </View>
        </Animated.View>

        {/* Bottom Section - Seed grid & actions */}
        <Animated.View layout={Layout.duration(300)} style={styles.bottomSection}>
          <View style={styles.seedContainer}>
            {generationError ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={28} color={palette.brandRed} />
                <Text style={styles.errorBoxText}>{generationError}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retry recovery phrase generation"
                  style={styles.retryButton}
                  onPress={generateMnemonicPhrase}
                >
                  <Ionicons name="refresh-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.retryButtonText}>Retry Generation</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={styles.seedGrid}>
                  {isGenerating
                    ? Array.from({ length: 12 }).map((_, i) => <SkeletonPill key={i} />)
                    : seedPhrase.map((word, index) => (
                        <View key={`${word}-${index}`} style={styles.seedItem}>
                          <Text style={styles.seedText}>{word}</Text>
                        </View>
                      ))}
                </View>

                <Animated.View style={[styles.copyButtonRing, copyRingStyle]}>
                  <Animated.View style={[styles.copyButtonFill, copyFillStyle]}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Copy to clipboard"
                      style={styles.copyButtonInner}
                      onPress={handleCopy}
                      disabled={isGenerating || seedPhrase.length === 0}
                    >
                      <Ionicons
                        name={isCopied ? 'checkmark' : 'copy-outline'}
                        size={16}
                        color={isCopied ? '#4ADE80' : palette.sand}
                      />
                      <Animated.Text style={[styles.copyText, copyTextStyle]}>
                        {isCopied ? OnboardingCopy.create.copied : OnboardingCopy.create.copy}
                      </Animated.Text>
                    </Pressable>
                  </Animated.View>
                </Animated.View>
              </>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue"
              style={[styles.redButton, !canContinue && styles.redButtonDisabled]}
              disabled={!canContinue}
              onPress={handleContinue}
            >
              <Text style={styles.redButtonText}>{OnboardingCopy.create.continueButton}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 20,
  },
  headerContainer: {
    gap: 32,
  },
  titleContainer: {
    minHeight: 80,
    justifyContent: 'center',
  },
  title: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 30,
    lineHeight: 38,
    textAlign: 'left',
  },
  featuresList: {
    width: '100%',
  },
  featureContainer: {
    gap: 12,
    width: '100%',
    alignItems: 'flex-start',
  },
  featureItem: {
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: palette.creamTranslucent,
    alignItems: 'center',
  },
  featureText: {
    color: palette.sand,
    fontFamily: Fonts.regular,
    fontSize: 16,
  },
  bottomSection: {
    gap: 12,
  },
  seedContainer: {
    width: '100%',
    gap: 20,
  },
  seedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  seedItem: {
    width: '23%',
    backgroundColor: palette.surfaceElevated,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  seedText: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  skeletonWrapper: {
    width: '23%',
  },
  skeletonContainer: {
    width: '100%',
  },
  copyButtonRing: {
    padding: 1.25,
    borderRadius: 13,
    alignSelf: 'flex-start',
  },
  copyButtonFill: {
    borderRadius: 11.75,
    overflow: 'hidden',
  },
  copyButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  copyText: {
    fontFamily: Fonts.medium,
  },
  redButton: {
    backgroundColor: palette.brandRedAlt,
    height: 56,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  redButtonDisabled: {
    opacity: 0.5,
  },
  redButtonText: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 16,
  },
  errorBox: {
    backgroundColor: 'rgba(255, 56, 60, 0.08)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 56, 60, 0.2)',
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  errorBoxText: {
    color: palette.sand,
    fontFamily: Fonts.regular,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: palette.brandRed,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 4,
  },
  retryButtonText: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
});
