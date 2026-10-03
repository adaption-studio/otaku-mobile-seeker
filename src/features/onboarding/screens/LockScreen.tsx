import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '@/design/components/AppButton';
import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';
import { isBiometricAvailable } from '@/services/auth/deviceAuth';
import type { LockMethod } from '@/services/storage/keys';
import { onboardingRepository } from '../data/onboardingRepository';
import { OnboardingCopy } from '../domain/onboardingCopy';

type LockOptionProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

function LockOption({ label, selected, onPress }: LockOptionProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.option, selected && styles.optionSelected]}>
      <AppText style={styles.optionLabel}>{label}</AppText>
    </Pressable>
  );
}

export function LockScreen() {
  const [method, setMethod] = useState<LockMethod>('biometric');
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  useEffect(() => {
    isBiometricAvailable()
      .then(setBiometricAvailable)
      .catch(() => setBiometricAvailable(false));
  }, []);

  const onContinue = useCallback(() => {
    onboardingRepository.setLockEnabled(true);
    onboardingRepository.setLockMethod(biometricAvailable ? method : 'passcode');
    // Flipping the flag re-renders the root guard, which redirects to `(app)`.
    onboardingRepository.setCompleted(true);
  }, [method, biometricAvailable]);

  return (
    <AppScreen style={styles.screen}>
      <View style={styles.content}>
        <AppText variant="title" style={styles.title}>
          {OnboardingCopy.lock.title}
        </AppText>
        <AppText color="textSecondary">{OnboardingCopy.lock.subtitle}</AppText>

        {biometricAvailable ? (
          <LockOption
            label={OnboardingCopy.lock.biometricLabel}
            selected={method === 'biometric'}
            onPress={() => setMethod('biometric')}
          />
        ) : null}

        <LockOption
          label={OnboardingCopy.lock.passcodeLabel}
          selected={method === 'passcode'}
          onPress={() => setMethod('passcode')}
        />
      </View>

      <AppButton label={OnboardingCopy.lock.action} onPress={onContinue} />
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
  option: {
    borderRadius: Radius.lg,
    padding: Spacing.four,
    backgroundColor: palette.creamTranslucent,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  optionSelected: {
    borderColor: palette.cream,
  },
  optionLabel: {
    color: palette.cream,
  },
});
