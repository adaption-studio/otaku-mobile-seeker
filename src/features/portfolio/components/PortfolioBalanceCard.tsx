import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { formatPercentChange, formatUsd } from '@/features/portfolio/domain/formatters';
import type { PortfolioSummary } from '@/features/portfolio/domain/portfolioTypes';

const SPARKLINE_ICON = require('@/assets/home-screen/sparkline.svg');

type PortfolioBalanceCardProps = {
  summary: PortfolioSummary;
};

export const PortfolioBalanceCard = memo(function PortfolioBalanceCard({
  summary,
}: PortfolioBalanceCardProps) {
  const isPositive = summary.changePercent >= 0;
  const changeColor = isPositive ? '#27C840' : '#FF4B4B';

  return (
    <AppSquircle
      borderRadius={32}
      borderSmoothing={1}
      backgroundColor="rgba(255, 255, 255, 0.01)"
      style={styles.card}>
      {/* Top row: Balance and Percent Change */}
      <View style={styles.topRow}>
        <AppText style={styles.balanceText} numberOfLines={1}>
          {formatUsd(summary.totalBalanceUsd)}
        </AppText>
        <AppText style={[styles.changeBadge, { color: changeColor }]}>
          {formatPercentChange(summary.changePercent)}
        </AppText>
      </View>

      {/* Center: Sparkline waveform chart */}
      <View style={styles.chartContainer}>
        <Image
          source={SPARKLINE_ICON}
          style={styles.sparkline}
          contentFit="contain"
        />
      </View>

      {/* Bottom indicator badge (Figma node 442:1391) */}
      <View style={[styles.indicatorBadge, { backgroundColor: changeColor }]} />
    </AppSquircle>
  );
});

const styles = StyleSheet.create({
  card: {
    width: '100%',
    height: 164,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 16,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  balanceText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 42,
    lineHeight: 50,
    color: palette.white,
    letterSpacing: -0.5,
  },
  changeBadge: {
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 18,
  },
  chartContainer: {
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  sparkline: {
    width: '100%',
    height: 33,
  },
  indicatorBadge: {
    width: 31,
    height: 5,
    borderRadius: 3,
  },
});
