import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useCurrency } from '@/shared/hooks/useCurrency';
import type { DiscoverToken } from '../domain/discoverTypes';
import {
  formatMarketCap as formatUsdMarketCap,
  formatPercentChange,
  formatPriceUsd,
} from '../domain/formatters';

type DiscoverTokenListItemProps = {
  token: DiscoverToken;
  rank?: number;
  onPress?: (token: DiscoverToken) => void;
};

export const DiscoverTokenListItem = memo(function DiscoverTokenListItem({
  token,
  rank,
  onPress,
}: DiscoverTokenListItemProps) {
  const { currency, formatAmount, formatMarketCap } = useCurrency();
  const isPositive = token.priceChangePercent >= 0;
  const changeColor = isPositive ? '#27C840' : '#FF4B4B';
  const priceDisplay = currency === 'USD' ? formatPriceUsd(token.priceUsd) : formatAmount(token.priceUsd);
  const marketCapDisplay = currency === 'USD' ? formatUsdMarketCap(token.marketCap) : formatMarketCap(token.marketCap);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${token.name} ${token.ticker} price ${priceDisplay}`}
      onPress={() => onPress?.(token)}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      {rank !== undefined ? (
        <View style={styles.rankColumn}>
          <AppText style={styles.rankText}>{rank}</AppText>
        </View>
      ) : null}

      <AppSquircle
        borderRadius={14}
        borderSmoothing={1}
        backgroundColor="rgba(255, 255, 255, 0.05)"
        style={styles.iconContainer}
      >
        <Image
          source={token.icon}
          style={styles.icon}
          contentFit="cover"
        />
      </AppSquircle>

      <View style={styles.middleColumn}>
        <View style={styles.titleRow}>
          <AppText style={styles.tokenName} numberOfLines={1}>
            {token.name}
          </AppText>
          <AppText style={styles.ticker} numberOfLines={1}>
            {token.ticker}
          </AppText>
        </View>

        <View style={styles.metaRow}>
          <AppText style={styles.timeframe}>{token.timeframe}</AppText>
          <AppText style={[styles.changePercent, { color: changeColor }]}>
            {formatPercentChange(token.priceChangePercent)}
          </AppText>
        </View>
      </View>

      <View style={styles.rightColumn}>
        <AppText style={styles.priceText} numberOfLines={1}>
          {priceDisplay}
        </AppText>

        <View style={styles.mcapRow}>
          <AppText style={styles.mcapLabel}>MCAP</AppText>
          <AppText style={styles.mcapValue}>{marketCapDisplay}</AppText>
        </View>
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
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    flexShrink: 0,
  },
  icon: {
    width: '100%',
    height: '100%',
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
  tokenName: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
    flexShrink: 1,
  },
  ticker: {
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.42)',
    flexShrink: 0,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeframe: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 15,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  changePercent: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 15,
  },
  rightColumn: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
  },
  priceText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
  },
  mcapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mcapLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 15,
    color: '#FEBC2F',
  },
  mcapValue: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 15,
    color: '#FEBC2F',
  },
  pressed: {
    opacity: 0.75,
  },
});
