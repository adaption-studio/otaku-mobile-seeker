import { useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** Single UI-thread opacity pulse shared across all bones inside a skeleton tree. */
export function useSkeletonPulse(duration = 850) {
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.75, { duration, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.35, { duration, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [duration, opacity]);

  return useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));
}
