import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppPinInput } from '@/design/components/AppPinInput';
import { AppPinKeypad } from '@/design/components/AppPinKeypad';
import { AppScreen } from '@/design/components/AppScreen';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { Spacing } from '@/design/foundations/spacing';
import { useOnboardingCopy } from '../hooks/useOnboardingCopy';
import { usePinSetup } from '../hooks/usePinSetup';

export function PinScreen() {
  const copy = useOnboardingCopy();
  const { step, value, appendDigit, removeDigit, goBack, error, isWorking } = usePinSetup();

  if (isWorking) {
    return (
      <AppScreen style={styles.screen}>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={palette.brandRedAlt} />
          <Text style={styles.loadingText}>{copy.pin.settingUp}</Text>
        </View>
      </AppScreen>
    );
  }

  return (
    <AppScreen style={styles.screen}>
      <View style={styles.content}>
        <View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.back}
            onPress={goBack}
          >
            <Ionicons name="arrow-back" size={24} color={palette.cream} />
          </Pressable>

          <View style={styles.header}>
            <Text style={styles.title}>
              {step === 'set' ? copy.pin.setTitle : copy.pin.confirmTitle}
            </Text>
            <Text style={styles.subtitle}>
              {step === 'set' ? copy.pin.setSubtitle : copy.pin.confirmSubtitle}
            </Text>
          </View>

          <View style={styles.inputArea}>
            <AppPinInput value={value} error={error} />
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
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
    minHeight: 88,
  },
  errorText: {
    marginTop: Spacing.three,
    color: palette.brandRedAlt,
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    textAlign: 'center',
  },
  keypadArea: {
    marginTop: Spacing.five,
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
