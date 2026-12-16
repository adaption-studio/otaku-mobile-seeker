import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { PermissionsAndroid, Text, View } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSwitch } from '@/design/components/AppSwitch';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import { RedButton, styles } from '../components/onboardingUi';
import { onboardingRepository } from '../data/onboardingRepository';
import { useOnboardingCopy } from '../hooks/useOnboardingCopy';

export function AssistantPermissionsScreen() {
  const copy = useOnboardingCopy();

  const [cameraEnabled, setCameraEnabled] = useState(() =>
    onboardingRepository.hasCameraEnabled()
  );

  const [isWorking, setIsWorking] = useState(false);

  const handleCameraToggle = useCallback(async (value: boolean) => {
    if (!value) {
      setCameraEnabled(false);

      return;
    }

    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
        {
          title: 'Otaku Camera Permission',
          message:
            'Otaku needs camera access to snap a photo and attach it to the assistant.',
          buttonPositive: 'Allow',
          buttonNegative: 'Deny',
        }
      );

      setCameraEnabled(granted === PermissionsAndroid.RESULTS.GRANTED);
    } catch (err: unknown) {
      console.warn(
        '[AssistantPermissionsScreen] Failed to request CAMERA permission:',
        err instanceof Error ? err.message : String(err)
      );
      setCameraEnabled(false);
    }
  }, []);

  const onContinue = useCallback(async () => {
    if (isWorking) {
      return;
    }

    setIsWorking(true);

    try {
      if (cameraEnabled) {
        const hasCamera = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.CAMERA
        );

        let cameraGranted = hasCamera;

        if (!hasCamera) {
          const res = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.CAMERA,
            {
              title: 'Otaku Camera Permission',
              message:
                'Otaku needs camera access to snap a photo and attach it to the assistant.',
              buttonPositive: 'Allow',
              buttonNegative: 'Deny',
            }
          );

          cameraGranted = res === PermissionsAndroid.RESULTS.GRANTED;
        }

        onboardingRepository.setCameraEnabled(cameraGranted);
      } else {
        onboardingRepository.setCameraEnabled(false);
      }
    } finally {
      setIsWorking(false);
    }

    if (walletAccountService.isSeekerConnectMode()) {
      onboardingRepository.setLockEnabled(false);
      onboardingRepository.setCompleted(true);
      router.replace('/portfolio');

      return;
    }

    router.push('/(auth)/lock');
  }, [cameraEnabled, isWorking]);

  return (
    <AppScreen style={styles.container}>
      <View style={[styles.content, styles.contentTop]}>
        <View style={styles.headerContainer}>
          <Text style={styles.title}>{copy.assistant.title}</Text>
        </View>

        <View style={styles.bottomSection}>
          <View style={styles.actionArea}>
            <View style={styles.switchContainer}>
              <View style={styles.switchTextGroup}>
                <Text style={styles.switchLabel}>
                  {copy.assistant.cameraLabel}
                </Text>
                <Text style={styles.switchSubLabel}>
                  {copy.assistant.cameraSubtitle}
                </Text>
              </View>
              <AppSwitch
                value={cameraEnabled}
                onValueChange={(val) => {
                  void handleCameraToggle(val);
                }}
              />
            </View>

            <RedButton
              label={copy.assistant.action}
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
