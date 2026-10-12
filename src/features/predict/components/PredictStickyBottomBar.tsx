import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictOutcomeItem } from '../domain/predictTypes';

type PredictStickyBottomBarProps = {
  outcomes: PredictOutcomeItem[];
  onSelectOutcome: (outcome: PredictOutcomeItem) => void;
};

export const PredictStickyBottomBar = memo(function PredictStickyBottomBar({
  outcomes,
  onSelectOutcome,
}: PredictStickyBottomBarProps) {
  const insets = useSafeAreaInsets();

  const topTwoOutcomes = outcomes.slice(0, 2);

  if (topTwoOutcomes.length < 2) {
    return null;
  }

  const [outcomeA, outcomeB] = topTwoOutcomes;

  return (
    <View style={[styles.container, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Predict ${outcomeA.name} at ${outcomeA.probabilityPercent} percent`}
        onPress={() => onSelectOutcome(outcomeA)}
        style={({ pressed }) => [styles.pillButton, pressed && styles.pressed]}
      >
        <AppText style={[styles.pillText, { color: outcomeA.color }]} numberOfLines={1}>
          {outcomeA.name} • {outcomeA.probabilityPercent}%
        </AppText>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Predict ${outcomeB.name} at ${outcomeB.probabilityPercent} percent`}
        onPress={() => onSelectOutcome(outcomeB)}
        style={({ pressed }) => [styles.pillButton, pressed && styles.pressed]}
      >
        <AppText style={[styles.pillText, { color: outcomeB.color }]} numberOfLines={1}>
          {outcomeB.name} • {outcomeB.probabilityPercent}%
        </AppText>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: 'rgba(18, 18, 18, 0.95)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  pillButton: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#1E1E20',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  pressed: {
    opacity: 0.8,
    backgroundColor: '#28282B',
  },
  pillText: {
    fontFamily: Fonts.bold,
    fontSize: 16,
  },
});
