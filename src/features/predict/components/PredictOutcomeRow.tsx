import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictOutcomeItem } from '../domain/predictTypes';

type PredictOutcomeRowProps = {
  outcome: PredictOutcomeItem;
  onSelect: (outcome: PredictOutcomeItem) => void;
};

export const PredictOutcomeRow = memo(function PredictOutcomeRow({
  outcome,
  onSelect,
}: PredictOutcomeRowProps) {
  const renderAvatar = () => {
    if (outcome.isUp) {
      return (
        <View style={[styles.avatarCircle, { backgroundColor: '#1A2E1F' }]}>
          <Ionicons name="caret-up" size={16} color="#22C55E" />
        </View>
      );
    }

    if (outcome.isDown) {
      return (
        <View style={[styles.avatarCircle, { backgroundColor: '#331B1B' }]}>
          <Ionicons name="caret-down" size={16} color="#EF4444" />
        </View>
      );
    }

    return (
      <View style={[styles.avatarCircle, { backgroundColor: '#262626' }]}>
        <AppText style={[styles.avatarLetter, { color: outcome.color }]}>
          {outcome.avatarLetter ?? outcome.name.slice(0, 2).toUpperCase()}
        </AppText>
      </View>
    );
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Select outcome ${outcome.name}, ${outcome.multiplier}, ${outcome.probabilityPercent} percent`}
      onPress={() => onSelect(outcome)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.left}>
        {renderAvatar()}
        <AppText style={styles.nameText} numberOfLines={1}>
          {outcome.name}
        </AppText>
      </View>

      <View style={styles.right}>
        <AppText style={styles.multiplierText}>{outcome.multiplier}</AppText>

        <AppSquircle
          borderRadius={14}
          borderSmoothing={1}
          backgroundColor="rgba(255, 255, 255, 0.08)"
          style={styles.percentBadge}
        >
          <AppText style={[styles.percentText, { color: outcome.color }]}>
            {outcome.probabilityPercent}%
          </AppText>
        </AppSquircle>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  pressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontFamily: Fonts.bold,
    fontSize: 14,
  },
  nameText: {
    fontFamily: Fonts.medium,
    fontSize: 16,
    color: palette.white,
    flex: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  multiplierText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  percentBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    minWidth: 54,
    alignItems: 'center',
  },
  percentText: {
    fontFamily: Fonts.displayBold,
    fontSize: 15,
  },
});
