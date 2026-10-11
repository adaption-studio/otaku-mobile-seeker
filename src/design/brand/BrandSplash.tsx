import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Keyframe } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppConfig } from '@/config/app';
import { Motion } from '@/design/foundations/motion';

/** Same asset the native splash uses, so the OS-to-JS hand-off has no size jump. */
const SPLASH_MARK = require('@/assets/logo/splash-icon-light.png');

/** Full-bleed Otaku app icon used as the in-app brand mark. */
const APP_ICON = require('@/assets/logo/ios-tinted.png');

const SPLASH_MARK_SIZE = AppConfig.splash.imageWidth;

const BRAND_MARK_SIZE = 128;

// Keyframes are module-scoped so they are allocated once and run on the UI thread.
const splashExit = new Keyframe({
  0: { opacity: 1, transform: [{ scale: 1 }] },
  50: { opacity: 1, transform: [{ scale: 1 }] },
  100: { opacity: 0, transform: [{ scale: 1.06 }], easing: Motion.easing.standard },
});

const markEnter = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 1.08 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: Motion.easing.standard },
});

/**
 * Continuation of the native splash. Paints one frame of the brand overlay, hides
 * the OS splash on first layout, then fades out on the UI thread before unmounting.
 */
export function BrandSplashOverlay({ isReady = true }: { isReady?: boolean }) {
  const [exiting, setExiting] = useState(false);
  const [mounted, setMounted] = useState(true);

  useEffect(() => {
    if (isReady && mounted && !exiting) {
      SplashScreen.hideAsync()
        .catch(() => {})
        .finally(() => {
          setExiting(true);
        });
    }
  }, [isReady, mounted, exiting]);

  if (!mounted) return null;

  const mark = (
    <Image
      style={styles.splashMark}
      source={SPLASH_MARK}
      contentFit="contain"
      priority="high"
      cachePolicy="memory-disk"
    />
  );

  if (exiting) {
    return (
      <Animated.View
        pointerEvents="none"
        entering={splashExit.duration(Motion.duration.splash).withCallback((finished) => {
          'worklet';

          if (finished) scheduleOnRN(setMounted, false);
        })}
        style={styles.splashOverlay}>
        {mark}
      </Animated.View>
    );
  }

  return (
    <View pointerEvents="none" style={styles.splashOverlay}>
      {mark}
    </View>
  );
}

/** Animated Otaku app icon for hero / empty states. */
export function AnimatedBrandMark() {
  return (
    <View style={styles.markContainer}>
      <Animated.View entering={markEnter.duration(Motion.duration.slow)} style={styles.markFrame}>
        <Image style={styles.markImage} source={APP_ICON} contentFit="cover" priority="high" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  splashOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: AppConfig.splash.backgroundColor,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  splashMark: {
    width: SPLASH_MARK_SIZE,
    height: SPLASH_MARK_SIZE,
  },
  markContainer: {
    width: BRAND_MARK_SIZE,
    height: BRAND_MARK_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markFrame: {
    width: BRAND_MARK_SIZE,
    height: BRAND_MARK_SIZE,
    borderRadius: 32,
    overflow: 'hidden',
  },
  markImage: {
    width: BRAND_MARK_SIZE,
    height: BRAND_MARK_SIZE,
  },
});
