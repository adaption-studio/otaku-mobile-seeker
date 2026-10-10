import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { DiscoverToken } from '../domain/discoverTypes';
import {
  formatMarketCap,
  formatPercentChange,
  formatPriceUsd,
} from '../domain/formatters';

type DiscoverTokenListItemProps = {
  token: DiscoverToken;
  onPress?: (token: DiscoverToken) => void;
};

export const DiscoverTokenListItem = memo(function DiscoverTokenListItem({
  token,
  onPress,
}: DiscoverTokenListItemProps) {
  const isPositive = token.priceChangePercent >= 0;
  const changeColor = isPositive ? '#27C840' : '#FF4B4B';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${token.name} ${token.ticker} price ${formatPriceUsd(token.priceUsd)}`}
      onPress={() => onPress?.(token)}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      {/* Token Icon (Figma node 442:1724) */}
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

      {/* Middle: Token Name + Ticker & Timeframe + Change */}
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

      {/* Right Column: Token Price & Market Cap (Figma node 442:1718, 442:1722, 442:1723) */}
      <View style={styles.rightColumn}>
        <AppText style={styles.priceText} numberOfLines={1}>
          {formatPriceUsd(token.priceUsd)}
        </AppText>

        <View style={styles.mcapRow}>
          <AppText style={styles.mcapLabel}>MCAP</AppText>
          <AppText style={styles.mcapValue}>{formatMarketCap(token.marketCap)}</AppText>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingVertical: 10,
    gap: 10,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  icon: {
    width: '100%',
    height: '100%',
  },
  middleColumn: {
    flex: 1,
    justifyContent: 'center',
    gap: 5,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexShrink: 1,
  },
  tokenName: {
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 19,
    color: palette.white,
    flexShrink: 1,
  },
  ticker: {
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.40)',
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
    lineHeight: 14,
    color: palette.white,
  },
  changePercent: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
  rightColumn: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 5,
    flexShrink: 0,
  },
  priceText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 19,
    color: palette.white,
  },
  mcapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mcapLabel: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
    color: '#FEBC2F',
  },
  mcapValue: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
    color: '#FEBC2F',
  },
  pressed: {
    opacity: 0.75,
  },
});
