import { Ionicons } from '@expo/vector-icons';
import * as bip39 from 'bip39';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { memo, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  Layout,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSkeleton } from '@/design/components/AppSkeleton';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { onboardingSession } from '../data/onboardingSession';
import { OnboardingCopy } from '../domain/onboardingCopy';

function FeatureItem({ text }: { text: string }) {
  return (
    <View style={styles.featureItem}>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

function SkeletonPill() {
  return (
    <View style={[styles.seedItem, styles.skeletonItem]}>
      <AppSkeleton
        isLoading
        layout={[{ width: 56, height: 12, borderRadius: 6 }]}
        containerStyle={styles.skeletonContainer}
        boneColor="rgba(255, 250, 242, 0.08)"
        highlightColor="rgba(255, 250, 242, 0.22)"
        animationType="pulse"
      />
    </View>
  );
}

export const CreateWalletScreen = memo(function CreateWalletScreen() {
  const insets = useSafeAreaInsets();
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [seedPhrase, setSeedPhrase] = useState<string[]>([]);
  const [isCopied, setIsCopied] = useState(false);
  const copyProgress = useSharedValue(0);

  const generateMnemonicPhrase = useCallback(() => {
    setIsGenerating(true);
    setGenerationError(null);

    const runGeneration = () => {
      try {
        const mnemonic = bip39.generateMnemonic(128);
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
    generateMnemonicPhrase();
  }, [generateMnemonicPhrase]);

  const handleCopy = useCallback(async () => {
    if (seedPhrase.length === 0) return;

    try {
      await Clipboard.setStringAsync(seedPhrase.join(' '));
      setIsCopied(true);
      copyProgress.value = withTiming(1, { duration: 300 });

      setTimeout(() => {
        setIsCopied(false);
        copyProgress.value = withTiming(0, { duration: 300 });
      }, 2000);
    } catch (err: unknown) {
      console.error(
        '[CreateWallet] Failed to copy seed phrase to clipboard:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }, [copyProgress, seedPhrase]);

  const handleContinue = useCallback(() => {
    if (seedPhrase.length === 0) {
      console.error('[CreateWallet] Attempted to continue without generated recovery phrase');
      throw new Error('[CreateWallet] Cannot continue: Recovery phrase has not been generated.');
    }

    onboardingSession.setPendingKeyring({
      type: 'HD Key Tree',
      data: {
        mnemonic: seedPhrase.join(' '),
        numberOfAccounts: 1,
        hdPath: "m/44'/501'/0'/0'",
      },
    });

    router.push('/(auth)/referral');
  }, [seedPhrase]);

  const copyButtonStyle = useAnimatedStyle(() => {
    return {
      borderColor: interpolateColor(
        copyProgress.value,
        [0, 1],
        ['#333333', '#4ADE80']
      ),
    };
  });

  const copyTextStyle = useAnimatedStyle(() => {
    return {
      color: interpolateColor(
        copyProgress.value,
        [0, 1],
        [palette.sand, '#4ADE80']
      ),
    };
  });

  return (
    <AppScreen style={[styles.container, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.content}>
        {/* Header Section */}
        <Animated.View layout={Layout.duration(300)} style={styles.headerContainer}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>
              {OnboardingCopy.create.title}
            </Text>
          </View>

          <View style={styles.featuresList}>
            <View style={styles.featureContainer}>
              {OnboardingCopy.create.features.map((text) => (
                <FeatureItem key={text} text={text} />
              ))}
            </View>
          </View>
        </Animated.View>

        {/* Bottom Section - Seed Phrase Grid & Actions */}
        <Animated.View layout={Layout.duration(300)} style={styles.bottomSection}>
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.seedContainer}>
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
              <View style={styles.seedGrid}>
                {isGenerating ? (
                  Array.from({ length: 12 }).map((_, i) => (
                    <SkeletonPill key={i} />
                  ))
                ) : (
                  seedPhrase.map((word, index) => (
                    <View key={index} style={styles.seedItem}>
                      <Text style={styles.seedText}>{word}</Text>
                    </View>
                  ))
                )}
              </View>
            )}

            <Animated.View style={[styles.copyButton, copyButtonStyle]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy to clipboard"
                style={styles.copyButtonInner}
                onPress={handleCopy}
                disabled={isGenerating || seedPhrase.length === 0 || Boolean(generationError)}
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

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue"
              style={[
                styles.redButton,
                (isGenerating || seedPhrase.length === 0 || Boolean(generationError)) &&
                  styles.redButtonDisabled,
              ]}
              disabled={isGenerating || seedPhrase.length === 0 || Boolean(generationError)}
              onPress={handleContinue}
            >
              <Text style={styles.redButtonText}>{OnboardingCopy.create.continueButton}</Text>
            </Pressable>
          </Animated.View>
        </Animated.View>
      </View>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  headerContainer: {
    gap: 28,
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
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 250, 242, 0.05)',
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
    gap: 16,
  },
  seedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  seedItem: {
    width: '31%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 250, 242, 0.05)',
  },
  seedText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  skeletonItem: {
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  skeletonContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  copyButton: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#333333',
    backgroundColor: 'rgba(255, 250, 242, 0.05)',
  },
  copyButtonInner: {
    height: 52,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  copyText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  redButton: {
    height: 56,
    borderRadius: 14,
    backgroundColor: '#FF4245',
    justifyContent: 'center',
    alignItems: 'center',
  },
  redButtonDisabled: {
    opacity: 0.5,
  },
  redButtonText: {
    color: '#FFFFFF',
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
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
});
