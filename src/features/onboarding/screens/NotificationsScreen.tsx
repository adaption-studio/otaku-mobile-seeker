import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSwitch } from '@/design/components/AppSwitch';
import { usePushNotifications } from '@/shared/providers/PushNotificationsProvider';
import { RedButton, styles } from '../components/onboardingUi';
import { onboardingRepository } from '../data/onboardingRepository';
import { OnboardingCopy } from '../domain/onboardingCopy';

export function NotificationsScreen() {
  const { requestPermission } = usePushNotifications();

  const [enabled, setEnabled] = useState(() =>
    onboardingRepository.hasNotificationsEnabled()
  );

  const [isWorking, setIsWorking] = useState(false);

  const onContinue = useCallback(async () => {
    if (isWorking) {
      return;
    }

    setIsWorking(true);

    try {
      const token = enabled ? await requestPermission() : null;
      onboardingRepository.setNotificationsEnabled(token !== null);
    } finally {
      setIsWorking(false);
    }

    router.push('/(auth)/assistant');
  }, [enabled, isWorking, requestPermission]);

  return (
    <AppScreen style={styles.container}>
      <View style={[styles.content, styles.contentTop]}>
        <View style={styles.headerContainer}>
          <Text style={styles.title}>{OnboardingCopy.notifications.title}</Text>
        </View>

        <View style={styles.bottomSection}>
          <View style={styles.actionArea}>
            <View style={styles.switchContainer}>
              <View style={styles.switchTextGroup}>
                <Text style={styles.switchLabel}>
                  {OnboardingCopy.notifications.label}
                </Text>
              </View>
              <AppSwitch value={enabled} onValueChange={setEnabled} />
            </View>

            <RedButton
              label={OnboardingCopy.notifications.action}
              onPress={() => {
                void onContinue();
              }}
              loading={isWorking}
            />
          </View>
        </View>
      </View>
    </AppScreen>
  );
}
