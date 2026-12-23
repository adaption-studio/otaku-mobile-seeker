import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictTimeframe } from '../domain/predictTypes';

type PredictTimeframeSelectorProps = {
  timeframes: PredictTimeframe[];
  selected: PredictTimeframe;
  onSelect: (tf: PredictTimeframe) => void;
  volumeLabel?: string;
  showIndicators?: boolean;
};

export const PredictTimeframeSelector = memo(function PredictTimeframeSelector({
  timeframes,
  selected,
  onSelect,
  volumeLabel,
  showIndicators = false,
}: PredictTimeframeSelectorProps) {
  return (
    <View style={styles.container}>
      {volumeLabel ? (
        <AppText style={styles.volumeText} numberOfLines={1}>
          {volumeLabel} vol
        </AppText>
      ) : showIndicators ? (
        <View style={styles.indicatorsRow}>
          <AppText style={styles.indicatorDown}>▼</AppText>
          <AppText style={styles.indicatorUp}>▲</AppText>
          <AppText style={styles.indicatorUp}>▲</AppText>
        </View>
      ) : (
        <View />
      )}

      <View style={styles.pillsRow}>
        {timeframes.map((tf) => {
          const isActive = selected === tf;

          return (
            <Pressable
              key={tf}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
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
    paddingHorizontal: 18,
    marginTop: 2,
    marginBottom: 16,
  },
  volumeText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.55)',
    fontVariant: ['tabular-nums'],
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
    gap: 2,
  },
  pill: {
    minWidth: 40,
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  pillPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  pillText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontFamily: Fonts.displaySemibold,
  },
});
