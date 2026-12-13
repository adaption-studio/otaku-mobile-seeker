import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { getSvgPath } from 'figma-squircle';
import { useEffect } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { palette } from '@/design/foundations/colors';
import { Spacing } from '@/design/foundations/spacing';

const BOX_SIZE = 60;

const CORNER_RADIUS = 18;

const CORNER_SMOOTHING = 0.6;

const INACTIVE_BORDER_WIDTH = 1;

const ACTIVE_BORDER_WIDTH = 2;

const DOT_SIZE = 12;

const HIDDEN_INPUT_HEIGHT = 60;

function createSquircleStrokePath(strokeWidth: number): string {
  const innerSize = BOX_SIZE - strokeWidth;

  return getSvgPath({
    width: innerSize,
    height: innerSize,
    cornerRadius: CORNER_RADIUS - strokeWidth / 2,
    cornerSmoothing: CORNER_SMOOTHING,
  });
}

const INACTIVE_SQUIRCLE_PATH = createSquircleStrokePath(INACTIVE_BORDER_WIDTH);

const ACTIVE_SQUIRCLE_PATH = createSquircleStrokePath(ACTIVE_BORDER_WIDTH);

type AppPinInputProps = {
  value: string;
  length?: number;
  error?: string | null;
  /** When provided, a hidden numeric input collects digits from the keyboard. */
  onChange?: (value: string) => void;
  autoFocus?: boolean;
};

/**
 * Fixed-length PIN display: one rounded squircle box per digit with a shake on error.
 * Pass `onChange` for keyboard entry; omit it for display-only use driven by
 * `AppPinKeypad`. The app never stores the entered digits here.
 */
export function AppPinInput({ value, length = 4, error, onChange, autoFocus = true }: AppPinInputProps) {
  const shake = useSharedValue(0);

  useEffect(() => {
    if (error) {
      shake.value = withSequence(
        withTiming(10, { duration: 50 }),
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      );
    }
  }, [error, shake]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const handleChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');

    if (digits.length <= length) {
      onChange?.(digits);
    }
  };

  return (
    <Animated.View style={[styles.row, shakeStyle]}>
      {Array.from({ length }, (_, index) => {
        const filled = value.length > index;
        const active = value.length === index;

        const borderColor = error
          ? palette.brandRedAlt
          : active
            ? palette.cream
            : palette.dotBorder;

        const strokeWidth = active ? ACTIVE_BORDER_WIDTH : INACTIVE_BORDER_WIDTH;
        const strokeOffset = strokeWidth / 2;
        const path = active ? ACTIVE_SQUIRCLE_PATH : INACTIVE_SQUIRCLE_PATH;

        return (
          <View key={index} style={styles.box}>
            <Canvas style={styles.canvas}>
              <Group transform={[{ translateX: strokeOffset }, { translateY: strokeOffset }]}>
                <Path
                  path={path}
                  style="stroke"
                  strokeWidth={strokeWidth}
                  strokeCap="round"
                  strokeJoin="round"
                  color={borderColor}
                />
              </Group>
            </Canvas>
            {filled ? <View style={styles.dot} /> : null}
          </View>
        );
      })}

      {onChange ? (
        <TextInput
          style={styles.hiddenInput}
          value={value}
          onChangeText={handleChange}
          keyboardType="number-pad"
          maxLength={length}
          autoFocus={autoFocus}
          caretHidden
          accessibilityLabel="PIN input"
        />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.four,
  },
  box: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvas: {
    position: 'absolute',
    width: BOX_SIZE,
    height: BOX_SIZE,
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    backgroundColor: palette.cream,
  },
  hiddenInput: {
    position: 'absolute',
    width: '100%',
    height: HIDDEN_INPUT_HEIGHT,
    opacity: 0,
    zIndex: 2,
  },
});
