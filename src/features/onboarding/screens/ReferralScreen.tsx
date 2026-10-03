import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppButton } from '@/design/components/AppButton';
import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';
import { validateReferralCode } from '@/services/referral/referralApi';
import { onboardingRepository } from '../data/onboardingRepository';
import { OnboardingCopy } from '../domain/onboardingCopy';
import { isValidReferralCodeFormat, normalizeReferralCode } from '../domain/referralCode';

export function ReferralScreen() {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  const onContinue = useCallback(async () => {
    const normalized = normalizeReferralCode(code);

    if (normalized.length === 0) {
      router.push('/(auth)/notifications');

      return;
    }

    if (!isValidReferralCodeFormat(normalized)) {
      setError(OnboardingCopy.referral.invalid);

      return;
    }

    setIsWorking(true);
    setError(null);

    try {
      const result = await validateReferralCode(normalized);

      if (!result.valid) {
        setError(result.message ?? OnboardingCopy.referral.invalid);

        return;
      }

      onboardingRepository.setReferralCode(normalized);
      router.push('/(auth)/notifications');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : OnboardingCopy.referral.invalid);
    } finally {
      setIsWorking(false);
    }
  }, [code]);

  return (
    <AppScreen style={styles.screen}>
      <View style={styles.content}>
        <AppText variant="title" style={styles.title}>
          {OnboardingCopy.referral.title}
        </AppText>
        <AppText color="textSecondary">{OnboardingCopy.referral.subtitle}</AppText>

        <TextInput
          value={code}
          onChangeText={setCode}
          placeholder={OnboardingCopy.referral.placeholder}
          placeholderTextColor="rgba(255, 250, 242, 0.4)"
          autoCapitalize="characters"
          autoCorrect={false}
          style={styles.input}
        />

        {error !== null ? (
          <AppText variant="caption" style={styles.error}>
            {error}
          </AppText>
        ) : null}
      </View>

      <AppButton
        label={OnboardingCopy.referral.action}
        onPress={onContinue}
        loading={isWorking}
        disabled={isWorking}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: palette.ink,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    gap: Spacing.three,
  },
  title: {
    color: palette.cream,
  },
  input: {
    height: 56,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    backgroundColor: palette.creamTranslucent,
    color: palette.cream,
    fontFamily: Fonts.medium,
    fontSize: 16,
  },
  error: {
    color: palette.brandRedAlt,
  },
});
