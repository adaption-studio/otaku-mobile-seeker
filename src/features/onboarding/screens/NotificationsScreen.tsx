import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { PermissionsAndroid, Text, View } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSwitch } from '@/design/components/AppSwitch';
import { DaVoiceAssistantService } from '@/services/assistant/davoiceAssistant';
import { usePushNotifications } from '@/shared/providers/PushNotificationsProvider';
import { RedButton, styles } from '../components/onboardingUi';
import { onboardingRepository } from '../data/onboardingRepository';
import { OnboardingCopy } from '../domain/onboardingCopy';

export function NotificationsScreen() {
  const { requestPermission } = usePushNotifications();

  const [enabled, setEnabled] = useState(() =>
    onboardingRepository.hasNotificationsEnabled()
  );

  const [voiceEnabled, setVoiceEnabled] = useState(() =>
    onboardingRepository.hasVoiceAssistantEnabled()
  );

  const [isWorking, setIsWorking] = useState(false);

  const handleVoiceToggle = useCallback(async (value: boolean) => {
    if (!value) {
      setVoiceEnabled(false);

      return;
    }

    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: 'Otaku Microphone Permission',
          message:
            'Otaku needs microphone access to detect the "Need Help Now" wake phrase.',
          buttonPositive: 'Allow',
          buttonNegative: 'Deny',
        }
      );

      setVoiceEnabled(granted === PermissionsAndroid.RESULTS.GRANTED);
    } catch (err: unknown) {
      console.warn(
        '[NotificationsScreen] Failed to request RECORD_AUDIO permission:',
        err instanceof Error ? err.message : String(err)
      );
      setVoiceEnabled(false);
    }
  }, []);

  const onContinue = useCallback(async () => {
    if (isWorking) {
      return;
    }

    setIsWorking(true);

    try {
      const token = enabled ? await requestPermission() : null;

      onboardingRepository.setNotificationsEnabled(token !== null);

      if (voiceEnabled) {
        const hasMic = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
        );

        let micGranted = hasMic;

        if (!hasMic) {
          const res = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
            {
              title: 'Otaku Microphone Permission',
              message:
                'Otaku needs microphone access to detect the "Need Help Now" wake phrase.',
              buttonPositive: 'Allow',
              buttonNegative: 'Deny',
            }
          );

          micGranted = res === PermissionsAndroid.RESULTS.GRANTED;
        }

        onboardingRepository.setVoiceAssistantEnabled(micGranted);

        if (micGranted) {
          void DaVoiceAssistantService.startListening();
        }
      } else {
        onboardingRepository.setVoiceAssistantEnabled(false);
      }
    } finally {
      setIsWorking(false);
    }

    router.push('/(auth)/assistant');
  }, [enabled, isWorking, requestPermission, voiceEnabled]);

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

            <View style={styles.switchContainer}>
              <View style={styles.switchTextGroup}>
                <Text style={styles.switchLabel}>
                  {OnboardingCopy.notifications.voiceLabel}
                </Text>
                <Text style={styles.switchSubLabel}>
                  {OnboardingCopy.notifications.voiceSubtitle}
                </Text>
              </View>
              <AppSwitch
                value={voiceEnabled}
                onValueChange={(val) => {
                  void handleVoiceToggle(val);
                }}
              />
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
