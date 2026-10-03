import LottieView from 'lottie-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

const ONBOARDING_ANIMATION = require('@/assets/animations/onboarding-anime.json');

const ANIMATION_SIZE = 320;

/**
 * Brand animation for the onboarding screen.
 *
 * Plays once and holds its final frame (`loop={false}`). Memoized so parent
 * state changes (e.g. the terms checkbox) never re-render the native Lottie
 * view. `renderMode="AUTOMATIC"` lets Android use hardware acceleration when
 * the animation supports it.
 */
export const OnboardingAnimation = memo(function OnboardingAnimation() {
  return (
    <View style={styles.container}>
      <LottieView
        source={ONBOARDING_ANIMATION}
        style={styles.animation}
        autoPlay
        loop={false}
        resizeMode="contain"
        renderMode="AUTOMATIC"
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: ANIMATION_SIZE,
    height: ANIMATION_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  animation: {
    width: ANIMATION_SIZE,
    height: ANIMATION_SIZE,
  },
});
