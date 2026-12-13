import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import {
  formatFundingRatePercent,
  formatOpenInterestUsd,
} from '../data/perpMarketMapper';
import type { DiscoverPerpMarket } from '../domain/discoverTypes';
import { formatPercentChange, formatPriceUsd } from '../domain/formatters';

type DiscoverPerpListItemProps = {
  perp: DiscoverPerpMarket;
  rank: number;
  onPress?: (perp: DiscoverPerpMarket) => void;
};

/** Ranked perpetual contract row showing mark price, 24h change, funding rate, and open interest. */
export const DiscoverPerpListItem = memo(function DiscoverPerpListItem({
  perp,
  rank,
  onPress,
}: DiscoverPerpListItemProps) {
  const fundingPositive = perp.fundingRatePercent >= 0;
  const fundingColor = fundingPositive ? '#27C840' : '#FF4B4B';
  const changePositive = perp.priceChangePercent >= 0;
  const changeColor = changePositive ? '#27C840' : '#FF4B4B';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${perp.symbol} ${perp.underlyingName} mark price ${formatPriceUsd(perp.markPriceUsd)}`}
      onPress={() => onPress?.(perp)}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      <View style={styles.rankColumn}>
        <AppText style={styles.rankText}>{rank}</AppText>
      </View>

      <AppSquircle
        borderRadius={14}
        borderSmoothing={1}
        backgroundColor="#262626"
        style={styles.badgeBox}
      >
        <AppText style={styles.badgeText}>PERP</AppText>
      </AppSquircle>

      <View style={styles.middleColumn}>
        <View style={styles.titleRow}>
          <AppText style={styles.symbolText} numberOfLines={1}>
            {perp.symbol}
          </AppText>
          <AppText style={styles.underlyingText} numberOfLines={1}>
            {perp.underlyingName}
          </AppText>
        </View>

        <View style={styles.metaRow}>
          <AppText style={styles.metaLabel}>Funding </AppText>
          <AppText style={[styles.fundingText, { color: fundingColor }]}>
            {formatFundingRatePercent(perp.fundingRatePercent)}
          </AppText>
          <AppText style={styles.metaLabel} numberOfLines={1}>
            {' · OI '}
            {formatOpenInterestUsd(perp.openInterestUsd)}
          </AppText>
        </View>
      </View>

      <View style={styles.rightColumn}>
        <AppText style={styles.priceText} numberOfLines={1}>
          {formatPriceUsd(perp.markPriceUsd)}
        </AppText>
        <AppText style={[styles.changeText, { color: changeColor }]}>
          {formatPercentChange(perp.priceChangePercent)}
        </AppText>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 10,
  },
  rankColumn: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rankText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.45)',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  badgeBox: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  badgeText: {
    fontFamily: Fonts.displayBold,
    fontSize: 10.5,
    lineHeight: 13,
    letterSpacing: 0.5,
    color: palette.white,
  },
  middleColumn: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexShrink: 1,
  },
  symbolText: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 15.5,
    lineHeight: 20,
    color: palette.white,
    flexShrink: 0,
  },
  underlyingText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.42)',
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
  },
  metaLabel: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 15,
    color: 'rgba(255, 255, 255, 0.45)',
    fontVariant: ['tabular-nums'],
  },
  fundingText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 15,
    fontVariant: ['tabular-nums'],
  },
  rightColumn: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
  },
  priceText: {
    fontFamily: Fonts.displayBold,
    fontSize: 15.5,
    lineHeight: 20,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  changeText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12.5,
    lineHeight: 15,
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.75,
  },
});
