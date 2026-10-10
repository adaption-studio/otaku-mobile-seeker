import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { AgentTokenHolding } from '../domain/agentTypes';

type AgentAssetRowProps = {
  item: AgentTokenHolding;
};

export const AgentAssetRow = memo(function AgentAssetRow({
  item,
}: AgentAssetRowProps) {
  const isPositive = item.change1hPercent >= 0;
  const changeColor = isPositive ? '#27C840' : '#FF4B4B';
  const changeSign = isPositive ? '+' : '';

  return (
    <View style={styles.container}>
      {/* Left section: Avatar & Details (Figma node 447:2607) */}
      <View style={styles.leftSection}>
        <Image
          source={item.avatar}
          style={styles.avatar}
          contentFit="cover"
        />

        <View style={styles.tokenInfo}>
          {/* Token Name & Symbol (Figma node 447:2610) */}
          <View style={styles.nameRow}>
            <AppText style={styles.tokenName} numberOfLines={1}>
              {item.name}
            </AppText>
            <AppText style={styles.tokenSymbol}>
              {item.symbol}
            </AppText>
          </View>

          {/* 1h Change (Figma node 447:2613) */}
          <View style={styles.changeRow}>
            <AppText style={styles.timeframeText}>1h</AppText>
            <AppText style={[styles.changeText, { color: changeColor }]}>
              {`${changeSign}${item.change1hPercent.toFixed(2)}%`}
            </AppText>
          </View>
        </View>
      </View>

      {/* Right section: Price & Market Cap (Figma node 447:2616) */}
      <View style={styles.rightSection}>
        <AppText style={styles.priceText} numberOfLines={1}>
          {`$${item.priceUsd.toFixed(3)}`}
        </AppText>

        <View style={styles.mcapRow}>
          <AppText style={styles.mcapLabel}>MCAP</AppText>
          <AppText style={styles.mcapValue}>{item.marketCapUsd}</AppText>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    minHeight: 56,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 18,
    backgroundColor: '#2A2A2A',
  },
  tokenInfo: {
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tokenName: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 19,
    color: '#FFFFFF',
  },
  tokenSymbol: {
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeframeText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
    color: 'rgba(255, 255, 255, 0.50)',
  },
  changeText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 14,
  },
  rightSection: {
    alignItems: 'flex-end',
    gap: 3,
  },
  priceText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 19,
    color: '#FFFFFF',
    textAlign: 'right',
  },
  mcapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mcapLabel: {
    fontFamily: Fonts.displayMedium,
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
});
