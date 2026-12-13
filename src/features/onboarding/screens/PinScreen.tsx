import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppPinInput } from '@/design/components/AppPinInput';
import { AppPinKeypad } from '@/design/components/AppPinKeypad';
import { AppScreen } from '@/design/components/AppScreen';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { Spacing } from '@/design/foundations/spacing';
import { useSecureScreen } from '@/shared/hooks/useSecureScreen';
import { OnboardingCopy } from '../domain/onboardingCopy';
import { usePinSetup } from '../hooks/usePinSetup';

export function PinScreen() {
  useSecureScreen(true);

  const { step, value, appendDigit, removeDigit, error, isWorking } = usePinSetup();

  if (isWorking) {
    return (
      <AppScreen style={styles.screen}>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={palette.brandRedAlt} />
          <Text style={styles.loadingText}>{OnboardingCopy.pin.settingUp}</Text>
        </View>
      </AppScreen>
    );
  }

  return (
    <AppScreen style={styles.screen}>
      <View style={styles.content}>
        <View>
          <Pressable style={styles.back} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={palette.cream} />
          </Pressable>

          <View style={styles.header}>
            <Text style={styles.title}>
              {step === 'set' ? OnboardingCopy.pin.setTitle : OnboardingCopy.pin.confirmTitle}
            </Text>
            <Text style={styles.subtitle}>
              {step === 'set' ? OnboardingCopy.pin.setSubtitle : OnboardingCopy.pin.confirmSubtitle}
            </Text>
          </View>

          <View style={styles.inputArea}>
            <AppPinInput value={value} error={error} />
          </View>
        </View>

        <View style={styles.keypadArea}>
          <AppPinKeypad onDigit={appendDigit} onBackspace={removeDigit} />
        </View>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: palette.ink,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.four,
  },
  back: {
    marginTop: Spacing.four,
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  header: {
    marginTop: Spacing.five,
    alignItems: 'center',
  },
  title: {
    color: palette.white,
    fontFamily: Fonts.semibold,
    fontSize: 24,
    marginBottom: Spacing.two,
  },
  subtitle: {
    color: palette.pinMuted,
    fontFamily: Fonts.regular,
    fontSize: 14,
    textAlign: 'center',
  },
  inputArea: {
    marginTop: Spacing.six,
    alignItems: 'center',
  },
  keypadArea: {
    marginTop: Spacing.six,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  loadingText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 18,
    textAlign: 'center',
  },
});
