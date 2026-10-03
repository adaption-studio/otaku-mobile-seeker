import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { Keyframe } from 'react-native-reanimated';

import { Motion } from '@/design/foundations/motion';

const APP_ICON = require('@/assets/logo/ios-tinted.png');

const BRAND_MARK_SIZE = 128;

const markEnter = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 1.08 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: Motion.easing.standard },
});

/** Web has no native splash, so there is nothing to hand off from. */
export function BrandSplashOverlay() {
  return null;
}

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
