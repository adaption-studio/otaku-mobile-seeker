import { useEffect } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { palette } from '@/design/foundations/colors';
import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';

const BOX_SIZE = 60;

const DOT_SIZE = 12;

const HIDDEN_INPUT_HEIGHT = 60;

type AppPinInputProps = {
  value: string;
  length?: number;
  error?: string | null;
  /** When provided, a hidden numeric input collects digits from the keyboard. */
  onChange?: (value: string) => void;
  autoFocus?: boolean;
};

/**
 * Fixed-length PIN display: one rounded box per digit with a shake on error.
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

        return (
          <View
            key={index}
            style={[styles.box, active && styles.boxActive, error ? styles.boxError : null]}>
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
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: palette.dotBorder,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxActive: {
    borderWidth: 2,
    borderColor: palette.cream,
  },
  boxError: {
    borderColor: palette.brandRedAlt,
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
