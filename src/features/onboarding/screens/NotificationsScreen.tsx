import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { AppButton } from '@/design/components/AppButton';
import { AppCard } from '@/design/components/AppCard';
import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Spacing } from '@/design/foundations/spacing';
import { requestPushPermission } from '@/services/notifications/expoNotifications';
import { onboardingRepository } from '../data/onboardingRepository';
import { OnboardingCopy } from '../domain/onboardingCopy';

export function NotificationsScreen() {
  const [enabled, setEnabled] = useState(() => onboardingRepository.hasNotificationsEnabled());
  const [isWorking, setIsWorking] = useState(false);

  const onContinue = useCallback(async () => {
    setIsWorking(true);

    try {
      const granted = enabled ? await requestPushPermission() : false;
      onboardingRepository.setNotificationsEnabled(granted);
      router.push('/(auth)/lock');
    } finally {
      setIsWorking(false);
    }
  }, [enabled]);

  return (
    <AppScreen style={styles.screen}>
      <View style={styles.content}>
        <AppText variant="title" style={styles.title}>
          {OnboardingCopy.notifications.title}
        </AppText>

        <AppCard style={styles.row}>
          <AppText>{OnboardingCopy.notifications.label}</AppText>
          <Switch
            value={enabled}
            onValueChange={setEnabled}
            trackColor={{ true: palette.brandRed, false: 'rgba(255, 250, 242, 0.2)' }}
            thumbColor={palette.cream}
          />
        </AppCard>
      </View>

      <AppButton
        label={OnboardingCopy.notifications.action}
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
});
