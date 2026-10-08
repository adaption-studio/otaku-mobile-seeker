import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { CurrencyOption } from '../domain/profileTypes';

type SegmentedCurrencyToggleProps = {
  value: CurrencyOption;
  onChange: (val: CurrencyOption) => void;
};

export const SegmentedCurrencyToggle = memo(function SegmentedCurrencyToggle({
  value,
  onChange,
}: SegmentedCurrencyToggleProps) {
  return (
    <View style={styles.track}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select USD currency"
        onPress={() => onChange('USD')}
        style={[styles.segment, value === 'USD' && styles.activeSegment]}
      >
        <AppText
          style={[styles.segmentText, value === 'USD' && styles.activeSegmentText]}
        >
          USD
        </AppText>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select SOL currency"
        onPress={() => onChange('SOL')}
        style={[styles.segment, value === 'SOL' && styles.activeSegment]}
      >
        <AppText
          style={[styles.segmentText, value === 'SOL' && styles.activeSegmentText]}
        >
          SOL
        </AppText>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    borderRadius: 14,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  segment: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeSegment: {
    backgroundColor: palette.white,
  },
  segmentText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 14,
    color: 'rgba(255, 255, 255, 0.40)',
  },
  activeSegmentText: {
    color: '#1A1A1A',
  },
});
