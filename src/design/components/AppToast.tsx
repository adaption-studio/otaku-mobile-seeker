import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';

export type ToastVariant = 'success' | 'error' | 'warning';

export type AppToastProps = {
  variant: ToastVariant;
  title: string;
  message?: string;
  duration?: number;
  onDismiss: () => void;
};

const HIDDEN_Y = -160;

const DEFAULT_DURATION = 5000;

const DISMISS_DISTANCE = 100;

const DISMISS_VELOCITY = 500;

/** Drag rubber-banding: free travel, then resistance, hard-capped. */
const DRAG_FREE = 70;

const DRAG_RESISTANCE = 0.3;

const DRAG_MAX = 140;

/**
 * Limits how far the toast visually follows the finger: free up to `DRAG_FREE`,
 * then heavily damped, never past `DRAG_MAX`. Worklet so it runs on the UI thread.
 */
function rubberBand(value: number): number {
  'worklet';
  const magnitude = Math.abs(value);

  if (magnitude <= DRAG_FREE) {
    return value;
  }

  const damped = DRAG_FREE + (magnitude - DRAG_FREE) * DRAG_RESISTANCE;

  return Math.sign(value) * Math.min(damped, DRAG_MAX);
}

/** Mascot artwork and accent per variant, mirroring the old Otaku app. */
const VARIANT_CONFIG = {
  success: {
    backgroundColor: palette.success,
    image: require('@/assets/mascot/thumbs-up.png'),
  },
  error: {
    backgroundColor: palette.brandRed,
    image: require('@/assets/mascot/thumbs-down.png'),
  },
  warning: {
    backgroundColor: palette.warning,
    image: require('@/assets/mascot/uncertain.png'),
  },
} as const;

/**
 * In-app notification banner (mascot + title/message). Springs in from the top,
 * auto-dismisses, and can be flicked off-screen in any direction or tapped. The
 * entrance and swipe are driven by Reanimated + Gesture Handler worklets, so they
 * run entirely on the UI thread.
 */
export const AppToast = memo(function AppToast({
  variant,
  title,
  message,
  duration = DEFAULT_DURATION,
  onDismiss,
}: AppToastProps) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const translateY = useSharedValue(HIDDEN_Y);
  const translateX = useSharedValue(0);
  const opacity = useSharedValue(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const config = VARIANT_CONFIG[variant];

  const hide = useCallback(() => {
    translateY.value = withTiming(HIDDEN_Y, { duration: 250 });
    opacity.value = withTiming(0, { duration: 250 }, () => {
      'worklet';
      scheduleOnRN(onDismiss);
    });
  }, [onDismiss, opacity, translateY]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    clearTimer();
    timerRef.current = setTimeout(hide, duration);
  }, [clearTimer, duration, hide]);

  useEffect(() => {
    translateY.value = withSpring(0, { damping: 27, stiffness: 100 });
    opacity.value = withTiming(1, { duration: 250 });
    startTimer();

    return clearTimer;
  }, [clearTimer, opacity, startTimer, translateY]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .onStart(() => {
          scheduleOnRN(clearTimer);
        })
        .onUpdate((event) => {
          translateX.value = rubberBand(event.translationX);
          translateY.value = rubberBand(event.translationY);
        })
        .onEnd((event) => {
          // Either axis can dismiss (velocity *or* distance), so a short fast
          // flick is not misrouted to the other axis. Upward takes priority;
          // downward never dismisses.
          const dismissUp =
            event.translationY <= -DISMISS_DISTANCE || event.velocityY <= -DISMISS_VELOCITY;

          const dismissSide =
            Math.abs(event.translationX) >= DISMISS_DISTANCE ||
            Math.abs(event.velocityX) >= DISMISS_VELOCITY;

          if (dismissUp) {
            translateX.value = withSpring(0);
            translateY.value = withTiming(-screenHeight, { duration: 200 }, () => {
              scheduleOnRN(onDismiss);
            });
            opacity.value = withTiming(0, { duration: 200 });

            return;
          }

          if (dismissSide) {
            const direction = event.translationX !== 0 ? event.translationX : event.velocityX;

            translateX.value = withTiming(direction > 0 ? screenWidth : -screenWidth, {
              duration: 200,
            }, () => {
              scheduleOnRN(onDismiss);
            });
            translateY.value = withSpring(0);
            opacity.value = withTiming(0, { duration: 200 });

            return;
          }

          translateX.value = withSpring(0);
          translateY.value = withSpring(0);
          scheduleOnRN(startTimer);
        }),
    [clearTimer, onDismiss, opacity, screenHeight, screenWidth, startTimer, translateX, translateY],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { translateX: translateX.value }],
    opacity: opacity.value,
  }));

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.container,
          { top: Math.max(insets.top, Spacing.two) + Spacing.two },
          animatedStyle,
        ]}>
        <Pressable accessibilityRole="alert" onPress={hide} style={styles.toast}>
          <View style={[styles.imageContainer, { backgroundColor: config.backgroundColor }]}>
            <Image source={config.image} style={styles.mascot} contentFit="contain" />
          </View>

          <View style={styles.content}>
            <Text numberOfLines={1} style={styles.title}>
              {title}
            </Text>
            {message !== undefined ? (
              <Text numberOfLines={2} style={styles.message}>
                {message}
              </Text>
            ) : null}
          </View>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: Spacing.four,
    right: Spacing.four,
    zIndex: 2,
  },
  toast: {
    flexDirection: 'row',
    backgroundColor: '#2A2A2A',
    borderRadius: Radius.xl,
    padding: Spacing.three,
    gap: Spacing.three,
    elevation: 8,
  },
  imageContainer: {
    width: 100,
    height: 100,
    borderRadius: Radius.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mascot: {
    width: 80,
    height: 80,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    gap: Spacing.half,
  },
  title: {
    color: palette.cream,
    fontSize: 16,
    fontFamily: Fonts.semibold,
  },
  message: {
    color: 'rgba(255, 250, 242, 0.6)',
    fontSize: 13,
    fontFamily: Fonts.regular,
  },
});
