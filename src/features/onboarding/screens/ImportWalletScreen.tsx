import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/design/components/AppButton';
import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Spacing } from '@/design/foundations/spacing';
import { seedVaultWallet } from '@/services/wallet/seedVaultWallet';
import { useNotification } from '@/shared/providers/NotificationProvider';
import { OnboardingCopy } from '../domain/onboardingCopy';

export function ImportWalletScreen() {
  const { showError } = useNotification();
  const [isWorking, setIsWorking] = useState(false);

  const onImport = useCallback(async () => {
    if (isWorking) {
      return;
    }

    setIsWorking(true);

    try {
      await seedVaultWallet.importSeed();
      router.push('/(auth)/referral');
    } catch (cause) {
      showError(
        OnboardingCopy.importWallet.errorTitle,
        cause instanceof Error ? cause.message : OnboardingCopy.importWallet.errorMessage,
      );
    } finally {
      setIsWorking(false);
    }
  }, [isWorking, showError]);

  return (
    <AppScreen style={styles.screen}>
      <View style={styles.content}>
        <AppText variant="title" style={styles.title}>
          {OnboardingCopy.importWallet.title}
        </AppText>
        <AppText color="textSecondary">{OnboardingCopy.importWallet.subtitle}</AppText>
      </View>

      <AppButton
        label={OnboardingCopy.importWallet.action}
        onPress={onImport}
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
});
