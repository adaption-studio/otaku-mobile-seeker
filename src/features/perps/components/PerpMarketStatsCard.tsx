import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { formatPrice } from '@/features/token-details/domain/tokenFormatters';
import type { PerpMarketDetail } from '../domain/perpTypes';

type PerpMarketStatsCardProps = {
  market: PerpMarketDetail;
};

function formatCompactUsd(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  }

  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(2)}M`;
  }

  if (amount >= 1_000) {
    return `$${(amount / 1_000).toFixed(1)}K`;
  }

  return `$${amount.toFixed(0)}`;
}

export const PerpMarketStatsCard = memo(function PerpMarketStatsCard({
  market,
}: PerpMarketStatsCardProps) {
  const fundingPositive = market.fundingRateHourlyPct >= 0;

  return (
    <AppSquircle
      borderRadius={24}
      borderSmoothing={1}
      backgroundColor="#202020"
      borderWidth={1}
      borderColor="rgba(255, 255, 255, 0.06)"
      style={styles.card}
    >
      <View style={styles.grid}>
        <View style={styles.cell}>
          <AppText style={styles.label}>Mark Price</AppText>
          <AppText style={styles.value}>{formatPrice(market.markPrice)}</AppText>
        </View>

        <View style={styles.cell}>
          <AppText style={styles.label}>Max Leverage</AppText>
          <AppText style={styles.value}>{market.maxLeverage}x</AppText>
        </View>

        <View style={styles.cell}>
          <AppText style={styles.label}>Funding (1h)</AppText>
          <AppText style={[styles.value, { color: fundingPositive ? '#27C840' : '#FF4B4B' }]}>
            {fundingPositive ? '+' : ''}
            {market.fundingRateHourlyPct.toFixed(4)}%
          </AppText>
        </View>

        {market.dayVolumeUsd !== undefined && market.dayVolumeUsd > 0 ? (
          <View style={styles.cell}>
            <AppText style={styles.label}>24h Volume</AppText>
            <AppText style={styles.value}>{formatCompactUsd(market.dayVolumeUsd)}</AppText>
          </View>
        ) : null}

        {market.openInterestUsd !== undefined && market.openInterestUsd > 0 ? (
          <View style={styles.cell}>
            <AppText style={styles.label}>Open Interest</AppText>
            <AppText style={styles.value}>{formatCompactUsd(market.openInterestUsd)}</AppText>
          </View>
        ) : null}

        {market.oraclePrice !== undefined && market.oraclePrice > 0 ? (
          <View style={styles.cell}>
            <AppText style={styles.label}>Oracle Price</AppText>
            <AppText style={styles.value}>{formatPrice(market.oraclePrice)}</AppText>
          </View>
        ) : null}

        <View style={styles.cell}>
          <AppText style={styles.label}>Asset Class</AppText>
          <AppText style={styles.value}>
            {market.assetClass.charAt(0).toUpperCase() + market.assetClass.slice(1)}
          </AppText>
        </View>

        <View style={styles.cell}>
          <AppText style={styles.label}>Taker Fee</AppText>
          <AppText style={styles.value}>{market.takerFeePct.toFixed(3)}%</AppText>
        </View>

        <View style={styles.cell}>
          <AppText style={styles.label}>Maker Fee</AppText>
          <AppText style={styles.value}>{market.makerFeePct.toFixed(3)}%</AppText>
        </View>
      </View>
    </AppSquircle>
  );
});

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 19,
    marginBottom: 16,
    backgroundColor: '#202020',
    borderRadius: 24,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    paddingVertical: 18,
    rowGap: 16,
  },
  cell: {
    width: '33.33%',
    gap: 4,
  },
  label: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  value: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14.5,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
});
