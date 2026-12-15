import { router } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSwitch } from '@/design/components/AppSwitch';
import { RedButton, styles } from '../components/onboardingUi';
import { useOnboardingCopy } from '../hooks/useOnboardingCopy';
import { useLockSetup } from '../hooks/useLockSetup';

export function LockScreen() {
  const copy = useOnboardingCopy();

  const {
    biometricAvailable,
    biometricEnabled,
    pinEnabled,
    toggleBiometric,
    togglePin,
    canContinue,
    prepare,
  } = useLockSetup();

  const onContinue = useCallback(() => {
    prepare();
    router.push('/(auth)/pin');
  }, [prepare]);

  return (
    <AppScreen style={styles.container}>
      <View style={[styles.content, styles.contentTop]}>
        <View style={styles.headerContainer}>
          <Text style={styles.title}>{copy.lock.title}</Text>
        </View>

        <View style={styles.bottomSection}>
          <View style={styles.actionArea}>
            {biometricAvailable ? (
              <View style={styles.switchContainer}>
                <Text style={styles.switchLabel}>{copy.lock.biometricLabel}</Text>
                <AppSwitch value={biometricEnabled} onValueChange={toggleBiometric} />
              </View>
            ) : null}

            <View style={styles.switchContainer}>
              <Text style={styles.switchLabel}>{copy.lock.pinLabel}</Text>
              <AppSwitch value={pinEnabled} onValueChange={togglePin} disabled={biometricEnabled} />
            </View>

            <RedButton
              label={copy.lock.action}
              onPress={onContinue}
              disabled={!canContinue}
            />
          </View>
        </View>
      </View>
    </AppScreen>
  );
}
