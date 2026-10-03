import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/design/components/AppButton';
import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Spacing } from '@/design/foundations/spacing';
import { authenticate } from '@/services/auth/deviceAuth';
import { OnboardingCopy } from '../domain/onboardingCopy';

/** Full-screen app lock. Uses OS device authentication; no passcode is stored. */
export function UnlockScreen({ onUnlocked }: { onUnlocked: () => void }) {
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unlock = useCallback(async () => {
    setIsWorking(true);
    setError(null);

    const success = await authenticate(OnboardingCopy.unlock.title);

    if (success) {
      onUnlocked();
    } else {
      setError(OnboardingCopy.unlock.error);
    }

    setIsWorking(false);
  }, [onUnlocked]);

  useEffect(() => {
    void unlock();
  }, [unlock]);

  return (
    <AppScreen style={styles.screen}>
      <View style={styles.content}>
        <AppText variant="title" style={styles.title}>
          {OnboardingCopy.unlock.title}
        </AppText>
        <AppText color="textSecondary">{OnboardingCopy.unlock.subtitle}</AppText>
        {error !== null ? (
          <AppText variant="caption" style={styles.error}>
            {error}
          </AppText>
        ) : null}
      </View>

      <AppButton
        label={OnboardingCopy.unlock.action}
        onPress={unlock}
        loading={isWorking}
        disabled={isWorking}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2000,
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
  error: {
    color: palette.brandRedAlt,
  },
});
