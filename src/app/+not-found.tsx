import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';
import { useOnboardingCompleted } from '@/features/onboarding/hooks/useOnboardingCompleted';

export default function NotFoundScreen() {
  const router = useRouter();
  const isOnboarded = useOnboardingCompleted();

  const handleGoHome = () => {
    router.replace(isOnboarded ? '/(app)/(tabs)/portfolio' : '/(auth)');
  };

  return (
    <AppScreen style={styles.content}>
      <AppText variant="title">Not found</AppText>
      <AppText color="textSecondary" align="center">
        This screen does not exist.
      </AppText>
      <Pressable
        accessibilityRole="button"
        hitSlop={12}
        onPress={handleGoHome}
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
      >
        <AppText variant="label" color="tint">
          Go home
        </AppText>
      </Pressable>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  button: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  buttonPressed: {
    opacity: 0.7,
  },
});
