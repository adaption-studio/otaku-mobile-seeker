import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { Spacing } from '@/design/foundations/spacing';

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

type AppPinKeypadProps = {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  /** When provided, a fingerprint key replaces the empty bottom-left cell. */
  onBiometric?: () => void;
};

/** Numeric keypad for PIN entry, styled as a flat 4x3 grid. */
export function AppPinKeypad({ onDigit, onBackspace, onBiometric }: AppPinKeypadProps) {
  return (
    <View style={styles.keypad}>
      {ROWS.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((digit) => (
            <Pressable key={digit} style={styles.key} onPress={() => onDigit(digit)}>
              <Text style={styles.digit}>{digit}</Text>
            </Pressable>
          ))}
        </View>
      ))}

      <View style={styles.row}>
        {onBiometric ? (
          <Pressable style={styles.key} onPress={onBiometric}>
            <Ionicons name="finger-print" size={30} color={palette.cream} />
          </Pressable>
        ) : (
          <View style={styles.key} />
        )}

        <Pressable style={styles.key} onPress={() => onDigit('0')}>
          <Text style={styles.digit}>0</Text>
        </Pressable>

        <Pressable style={styles.key} onPress={onBackspace}>
          <Ionicons name="backspace-outline" size={28} color={palette.brandRedAlt} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  keypad: {
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
    gap: Spacing.four,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  key: {
    width: 88,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: {
    color: palette.cream,
    fontFamily: Fonts.displayMedium,
    fontSize: 30,
  },
});
