import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useGamificationStats } from '../hooks/useGamificationStats';

function StatBlock({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statBlock}>
      <AppText style={styles.statValue}>{value}</AppText>
      <AppText style={styles.statLabel}>{label}</AppText>
    </View>
  );
}

/** Profile gamification card: points, rank, tier, transaction count. */
export const GamificationCard = memo(function GamificationCard() {
  const { stats, isLoading } = useGamificationStats();

  const tier = stats.tier.length > 0 ? stats.tier.replace(/_/g, ' ').toUpperCase() : 'NEWCOMER';

  return (
    <AppSquircle
      borderRadius={20}
      borderSmoothing={1}
      backgroundColor="#232323"
      borderWidth={1}
      borderColor="rgba(255, 255, 255, 0.06)"
      style={styles.card}
    >
      <View style={styles.headerRow}>
        <AppText style={styles.title}>Rewards</AppText>
        <View style={styles.tierPill}>
          <AppText style={styles.tierText}>{tier}</AppText>
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatBlock label="Points" value={isLoading ? '—' : stats.totalPoints.toLocaleString()} />
        <StatBlock label="Rank" value={isLoading || stats.rank <= 0 ? '—' : `#${stats.rank}`} />
        <StatBlock label="Txns" value={isLoading ? '—' : stats.totalTransactions.toLocaleString()} />
      </View>
    </AppSquircle>
  );
});

const styles = StyleSheet.create({
  card: {
    padding: 18,
    marginBottom: 16,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: palette.white,
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
  },
  tierPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
    backgroundColor: 'rgba(229, 57, 53, 0.16)',
  },
  tierText: {
    color: palette.brandRed,
    fontFamily: Fonts.medium,
    fontSize: 11,
    letterSpacing: 0.5,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statBlock: {
    flex: 1,
    gap: 3,
  },
  statValue: {
    color: palette.white,
    fontFamily: Fonts.displayMedium,
    fontSize: 20,
  },
  statLabel: {
    color: 'rgba(255,255,255,0.45)',
    fontFamily: Fonts.regular,
    fontSize: 12,
  },
});
