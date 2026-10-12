import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';

type TopThreeRank = 1 | 2 | 3;

const ROSETTE_THEMES: Record<TopThreeRank, { bg: string; text: string }> = {
  1: { bg: '#FEBC2F', text: '#1A1A1A' },
  2: { bg: '#E2E8F0', text: '#1A1A1A' },
  3: { bg: '#CD7F32', text: '#FFFFFF' },
};

function isTopThreeRank(r: number): r is TopThreeRank {
  return r === 1 || r === 2 || r === 3;
}

type RankBadgeProps = {
  rank: number;
};

export const RankBadge = memo(function RankBadge({ rank }: RankBadgeProps) {
  if (!isTopThreeRank(rank)) {
    return (
      <View style={styles.container}>
        <AppText style={styles.plainText}>{rank}</AppText>
      </View>
    );
  }

  const theme = ROSETTE_THEMES[rank];

  return (
    <View style={styles.container}>
      <View style={[styles.rosetteBase, { backgroundColor: theme.bg }]} />
      <View style={[styles.rosetteRotated, { backgroundColor: theme.bg }]} />
      <AppText style={[styles.rosetteText, { color: theme.text }]}>{rank}</AppText>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rosetteBase: {
    width: 18,
    height: 18,
    borderRadius: 4,
    position: 'absolute',
  },
  rosetteRotated: {
    width: 18,
    height: 18,
    borderRadius: 4,
    position: 'absolute',
    transform: [{ rotate: '45deg' }],
  },
  rosetteText: {
    fontFamily: Fonts.displayBold,
    fontSize: 11,
    lineHeight: 13,
    zIndex: 2,
    textAlign: 'center',
  },
  plainText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    lineHeight: 17,
    color: 'rgba(255, 255, 255, 0.45)',
    textAlign: 'center',
  },
});
