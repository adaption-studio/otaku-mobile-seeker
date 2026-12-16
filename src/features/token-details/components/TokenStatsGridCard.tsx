import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import type { TimeframeOption, TokenStats } from '../domain/tokenTypes';

type TokenStatsGridCardProps = {
  stats: TokenStats;
  timeframe: TimeframeOption;
};

export const TokenStatsGridCard = memo(function TokenStatsGridCard({
  stats,
  timeframe,
}: TokenStatsGridCardProps) {
  const { t } = useTranslation();
  const isNegativeVolume = !stats.volumeChangePositive || stats.volume24hChange.trim().startsWith('-');

  return (
    <AppSquircle
      borderRadius={24}
      borderSmoothing={1}
      backgroundColor="#202020"
      borderWidth={1}
      borderColor="rgba(255, 255, 255, 0.06)"
      style={styles.card}
    >
      <View style={styles.container}>
        {/* Row 1 */}
        <View style={styles.row}>
          <View style={styles.cell}>
            <AppText style={styles.cellText}>{t('tokenDetailsUi.mcap')}: {stats.mcap}</AppText>
          </View>
          <View style={styles.cell}>
            <AppText style={styles.cellText}>{t('tokenDetailsUi.dex')}: {stats.dex}</AppText>
          </View>
        </View>

        {/* Row 2 */}
        <View style={styles.row}>
          <View style={styles.cell}>
            <AppText style={styles.cellText}>{t('tokenDetailsUi.top10')}: {stats.top10}</AppText>
          </View>
          <View style={styles.cell}>
            <AppText style={styles.cellText}>{t('tokenDetailsUi.liq')}: {stats.liq}</AppText>
          </View>
        </View>

        {/* Row 3 */}
        <View style={styles.row}>
          <View style={styles.cell}>
            <AppText style={styles.cellText}>{t('tokenDetailsUi.snipper')}: {stats.snipper}</AppText>
          </View>
          <View style={styles.cell}>
            <AppText style={styles.cellText}>{t('tokenDetailsUi.holders')}: {stats.holders}</AppText>
          </View>
        </View>

        {/* Row 4 */}
        <View style={styles.row}>
          <View style={styles.cell}>
            <AppText style={styles.cellText}>{t('tokenDetailsUi.dev')}: {stats.dev}</AppText>
          </View>
          <View style={styles.cell}>
            <AppText style={styles.cellText}>{t('tokenDetailsUi.risk')}: {stats.risk}</AppText>
          </View>
        </View>

        {/* Row 5: Timeframe volume & change */}
        <View style={[styles.row, styles.lastRow]}>
          <View style={styles.fullCell}>
            <AppText style={styles.cellText}>
              {timeframe}: {stats.volume24h}{' '}
              <AppText
                style={
                  isNegativeVolume
                    ? styles.volumeChangeNegativeText
                    : styles.volumeChangePositiveText
                }
              >
                {stats.volume24hChange}
              </AppText>
            </AppText>
          </View>
        </View>
      </View>
    </AppSquircle>
  );
});

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 19,
    marginBottom: 12,
    backgroundColor: '#202020',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 24,
  },
  container: {
    paddingVertical: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 60,
  },
  lastRow: {
    height: 52,
  },
  cell: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  fullCell: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  cellText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 21,
    color: palette.white,
  },
  volumeChangePositiveText: {
    color: '#27C840',
  },
  volumeChangeNegativeText: {
    color: '#FF4B4B',
  },
});
