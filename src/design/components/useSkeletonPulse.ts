import { createElement, memo, type ReactNode, useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/** Opaque bone color on `#1A1A1A` screens (avoids 8-bit translucent alpha banding). */
export const SKELETON_BONE_COLOR = '#2C2C2C';

/** Slightly lifted opaque bone color on `#202020` / `#252525` cards. */
export const SKELETON_CARD_BONE_COLOR = '#333333';

const DEFAULT_CYCLE_MS = 1_550;

const WAVE_PHASE_STEP = 0.065;

const MIN_OPACITY = 0.34;

const OPACITY_SPAN = 0.58;

const TWO_PI = Math.PI * 2;

/**
 * Single continuous UI-thread clock (`0 → 1` linear loop) shared across all rows
 * in a skeleton list so every item stays locked to one buttery rhythm.
 */
export function useSkeletonClock(cycleMs = DEFAULT_CYCLE_MS): SharedValue<number> {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, {
        duration: cycleMs,
        easing: Easing.linear,
      }),
      -1,
      false,
    );

    return () => {
      cancelAnimation(progress);
    };
  }, [cycleMs, progress]);

  return progress;
}

/**
 * Smooth single-group breathing opacity driven by a continuous sine wave
 * (zero endpoint hitch, ~148 alpha steps on opaque bones).
 */
export function useSkeletonPulse(duration = DEFAULT_CYCLE_MS) {
  const progress = useSkeletonClock(duration);

  return useAnimatedStyle(() => {
    const wave = 0.5 + 0.5 * Math.sin(progress.value * TWO_PI);
    const smooth = wave * wave * (3 - 2 * wave);

    return {
      opacity: MIN_OPACITY + smooth * OPACITY_SPAN,
    };
  });
}

type SkeletonWaveGroupProps = {
  progress: SharedValue<number>;
  index?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Animated bone container that follows a calm top-to-bottom staggered wave rhythm
 * from a single shared UI-thread `progress` clock.
 */
export const SkeletonWaveGroup = memo(function SkeletonWaveGroup({
  progress,
  index = 0,
  style,
  children,
}: SkeletonWaveGroupProps) {
  const animatedStyle = useAnimatedStyle(() => {
    const phase = (progress.value - index * WAVE_PHASE_STEP) * TWO_PI;
    const wave = 0.5 + 0.5 * Math.sin(phase);
    const smooth = wave * wave * (3 - 2 * wave);

    return {
      opacity: MIN_OPACITY + smooth * OPACITY_SPAN,
    };
  });

  return createElement(Animated.View, { style: [style, animatedStyle] }, children);
});
