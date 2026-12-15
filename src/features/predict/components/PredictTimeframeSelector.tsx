import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictTimeframe } from '../domain/predictTypes';

type PredictTimeframeSelectorProps = {
  timeframes: PredictTimeframe[];
  selected: PredictTimeframe;
  onSelect: (tf: PredictTimeframe) => void;
  showIndicators?: boolean;
};

export const PredictTimeframeSelector = memo(function PredictTimeframeSelector({
  timeframes,
  selected,
  onSelect,
  showIndicators = false,
}: PredictTimeframeSelectorProps) {
  return (
    <View style={styles.container}>
      {showIndicators && (
        <View style={styles.indicatorsRow}>
          <AppText style={styles.indicatorDown}>▼</AppText>
          <AppText style={styles.indicatorUp}>▲</AppText>
          <AppText style={styles.indicatorUp}>▲</AppText>
        </View>
      )}

      <View style={styles.pillsRow}>
        {timeframes.map((tf) => {
          const isActive = selected === tf;

          return (
            <Pressable
              key={tf}
              accessibilityRole="button"
              accessibilityLabel={`Select timeframe ${tf}`}
              onPress={() => onSelect(tf)}
              style={({ pressed }) => [
                styles.pill,
                isActive && styles.pillActive,
                pressed && styles.pillPressed,
              ]}
            >
              <AppText style={[styles.pillText, isActive && styles.pillTextActive]}>
                {tf === 'LIVE' ? '• LIVE' : tf}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 4,
    marginBottom: 20,
  },
  indicatorsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  indicatorDown: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: '#EF4444',
  },
  indicatorUp: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: '#22C55E',
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flex: 1,
    gap: 4,
  },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 16,
  },
  pillActive: {
    backgroundColor: '#2A2A2A',
  },
  pillPressed: {
    opacity: 0.7,
  },
  pillText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
  },
});
