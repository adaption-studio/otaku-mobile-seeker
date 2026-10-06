import { router } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { FeaturePill, RedButton, styles } from '../components/onboardingUi';
import { OnboardingCopy } from '../domain/onboardingCopy';

export function CreateWalletScreen() {
  const onContinue = useCallback(() => {
    // Seed Vault trigger disabled for now:
    //   await seedVaultWallet.createSeed();
    router.push('/(auth)/referral');
  }, []);

  return (
    <AppScreen style={styles.container}>
      <View style={styles.content}>
        <View style={styles.headerContainer}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>{OnboardingCopy.create.seedTitle}</Text>
          </View>

          <View style={styles.featureContainer}>
            {OnboardingCopy.create.seedFeatures.map((text) => (
              <FeaturePill key={text} text={text} />
            ))}
          </View>
        </View>

        <View style={styles.bottomSection}>
          <View style={styles.actionArea}>
            <RedButton label={OnboardingCopy.create.action} onPress={onContinue} />
          </View>
        </View>
      </View>
    </AppScreen>
  );
}
