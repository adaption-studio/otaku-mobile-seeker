import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import {
  buildLeverageTicks,
  clampLeverage,
  findClosestLeverageTick,
} from '../domain/leverageTicks';

const THUMB_SIZE = 20;

const BADGE_WIDTH = 46;

type PerpLeverageSliderProps = {
  value: number;
  min?: number;
  max: number;
  accentColor?: string;
  onChange: (nextLeverage: number) => void;
};

export const PerpLeverageSlider = memo(function PerpLeverageSlider({
  value,
  min = 1,
  max,
  accentColor = '#27C840',
  onChange,
}: PerpLeverageSliderProps) {
  const safeMin = Math.max(1, Math.round(min));
  const safeMax = Math.max(safeMin + 1, Math.round(max));
  const clampedValue = clampLeverage(value, safeMin, safeMax);

  const [displayValue, setDisplayValue] = useState(clampedValue);
  const [trackWidth, setTrackWidth] = useState(0);

  const trackWidthSv = useSharedValue(0);
  const ratioSv = useSharedValue((clampedValue - safeMin) / (safeMax - safeMin));
  const lastStepSv = useSharedValue(clampedValue);
  const isDraggingSv = useSharedValue(false);

  const ticks = useMemo(() => buildLeverageTicks(safeMin, safeMax), [safeMin, safeMax]);

  const highlightedTick = useMemo(
    () => findClosestLeverageTick(displayValue, ticks),
    [displayValue, ticks],
  );

  useEffect(() => {
    setDisplayValue(clampedValue);

    if (!isDraggingSv.value) {
      lastStepSv.value = clampedValue;
      ratioSv.value = withSpring((clampedValue - safeMin) / (safeMax - safeMin), {
        damping: 22,
        stiffness: 280,
        mass: 0.6,
      });
    }
  }, [clampedValue, isDraggingSv, lastStepSv, ratioSv, safeMax, safeMin]);

  const commitStepFromUi = useCallback(
    (nextStep: number) => {
      setDisplayValue(nextStep);
      onChange(nextStep);
    },
    [onChange],
  );

  const handleTrackLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = event.nativeEvent.layout.width;

      if (nextWidth > 0 && Math.abs(nextWidth - trackWidth) >= 1) {
        setTrackWidth(nextWidth);
        trackWidthSv.value = nextWidth;
      }
    },
    [trackWidth, trackWidthSv],
  );

  const gesture = useMemo(() => {
    const span = safeMax - safeMin;

    const updateAtX = (rawX: number) => {
      'worklet';

      const usable = Math.max(1, trackWidthSv.value - THUMB_SIZE);
      const ratio = Math.min(1, Math.max(0, (rawX - THUMB_SIZE / 2) / usable));
      ratioSv.value = ratio;
      const stepped = Math.min(safeMax, Math.max(safeMin, Math.round(safeMin + ratio * span)));

      if (stepped !== lastStepSv.value) {
        lastStepSv.value = stepped;
        runOnJS(commitStepFromUi)(stepped);
      }
    };

    const pan = Gesture.Pan()
      .hitSlop({ top: 14, bottom: 14, left: 10, right: 10 })
      .minDistance(0)
      .onStart((evt) => {
        isDraggingSv.value = true;
        updateAtX(evt.x);
      })
      .onUpdate((evt) => {
        updateAtX(evt.x);
      })
      .onFinalize(() => {
        isDraggingSv.value = false;
        ratioSv.value = withSpring((lastStepSv.value - safeMin) / span, {
          damping: 22,
          stiffness: 280,
          mass: 0.6,
        });
      });

    const tap = Gesture.Tap()
      .hitSlop({ top: 14, bottom: 14, left: 10, right: 10 })
      .onEnd((evt) => {
        updateAtX(evt.x);
      });

    return Gesture.Simultaneous(tap, pan);
  }, [commitStepFromUi, isDraggingSv, lastStepSv, ratioSv, safeMax, safeMin, trackWidthSv]);

  const fillAnimatedStyle = useAnimatedStyle(() => {
    const usable = Math.max(0, trackWidthSv.value - THUMB_SIZE);

    return {
      width: THUMB_SIZE / 2 + ratioSv.value * usable,
    };
  });

  const thumbAnimatedStyle = useAnimatedStyle(() => {
    const usable = Math.max(0, trackWidthSv.value - THUMB_SIZE);

    return {
      transform: [{ translateX: ratioSv.value * usable }],
    };
  });

  const badgeAnimatedStyle = useAnimatedStyle(() => {
    const maxOffset = Math.max(0, trackWidthSv.value - BADGE_WIDTH);
    const usable = Math.max(0, trackWidthSv.value - THUMB_SIZE);
    const thumbCenter = THUMB_SIZE / 2 + ratioSv.value * usable;
    const targetLeft = Math.min(maxOffset, Math.max(0, thumbCenter - BADGE_WIDTH / 2));

    return {
      transform: [{ translateX: targetLeft }],
    };
  });

  const handleSelectTick = useCallback(
    (tick: number) => {
      const clamped = clampLeverage(tick, safeMin, safeMax);

      setDisplayValue(clamped);
      lastStepSv.value = clamped;
      ratioSv.value = withSpring((clamped - safeMin) / (safeMax - safeMin), {
        damping: 22,
        stiffness: 280,
        mass: 0.6,
      });
      onChange(clamped);
    },
    [lastStepSv, onChange, ratioSv, safeMax, safeMin],
  );

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <AppText style={styles.label}>Leverage</AppText>

        {trackWidth > 0 ? (
          <Animated.View style={[styles.badgeAnchor, badgeAnimatedStyle]}>
            <View style={[styles.badgePill, { backgroundColor: accentColor }]}>
              <AppText style={styles.badgeText} allowFontScaling={false}>
                {displayValue}x
              </AppText>
            </View>
            <View style={[styles.badgePointer, { borderTopColor: accentColor }]} />
          </Animated.View>
        ) : (
          <View style={[styles.badgePill, { backgroundColor: accentColor }]}>
            <AppText style={styles.badgeText} allowFontScaling={false}>
              {displayValue}x
            </AppText>
          </View>
        )}
      </View>

      <GestureDetector gesture={gesture}>
        <View
          accessibilityRole="adjustable"
          accessibilityLabel={`Leverage ${displayValue}x`}
          onLayout={handleTrackLayout}
          style={styles.trackTouchArea}
        >
          <View style={styles.trackBackground}>
            <Animated.View
              style={[styles.trackFill, { backgroundColor: accentColor }, fillAnimatedStyle]}
            />
          </View>

          <Animated.View
            style={[styles.thumb, { backgroundColor: accentColor }, thumbAnimatedStyle]}
          />
        </View>
      </GestureDetector>

      <View style={styles.ticksRow}>
        {ticks.map((tick) => {
          const isHighlighted = tick === highlightedTick;

          return (
            <Pressable
              key={tick}
              accessibilityRole="button"
              accessibilityLabel={`Set leverage to ${tick}x`}
              hitSlop={8}
              onPress={() => handleSelectTick(tick)}
            >
              <AppText style={[styles.tickText, isHighlighted && styles.tickTextActive]}>
                {tick}x
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 4,
    paddingHorizontal: 2,
  },
  topRow: {
    height: 30,
    justifyContent: 'center',
    position: 'relative',
  },
  label: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.52)',
  },
  badgeAnchor: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: BADGE_WIDTH,
    alignItems: 'center',
  },
  badgePill: {
    minWidth: BADGE_WIDTH,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: Fonts.displayBold,
    fontSize: 12.5,
    color: '#0D0D0E',
    fontVariant: ['tabular-nums'],
  },
  badgePointer: {
    width: 0,
    height: 0,
    borderLeftWidth: 4.5,
    borderRightWidth: 4.5,
    borderTopWidth: 5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  trackTouchArea: {
    height: 28,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBackground: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
  },
  trackFill: {
    height: 8,
    borderRadius: 4,
  },
  thumb: {
    position: 'absolute',
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 2,
    borderColor: '#1A1A1A',
  },
  ticksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  tickText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.45)',
    fontVariant: ['tabular-nums'],
  },
  tickTextActive: {
    fontFamily: Fonts.displayBold,
    color: palette.white,
  },
});
