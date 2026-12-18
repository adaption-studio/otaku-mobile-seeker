import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { formatPrice } from '@/features/token-details/domain/tokenFormatters';
import type { PerpPositionHoldingItem } from '../domain/portfolioTypes';

type PerpPositionHoldingRowProps = {
  item: PerpPositionHoldingItem;
  onPress: (item: PerpPositionHoldingItem) => void;
};

export const PerpPositionHoldingRow = memo(function PerpPositionHoldingRow({
  item,
  onPress,
}: PerpPositionHoldingRowProps) {
  const isLong = item.perpSide === 'long';
  const pnlPositive = item.unrealizedPnlUsd >= 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.symbol} ${item.perpSide} position`}
      onPress={() => onPress(item)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.badgeBox}>
        <AppText style={styles.badgeText}>{item.symbol.slice(0, 4)}</AppText>
      </View>

      <View style={styles.middleCol}>
        <View style={styles.titleRow}>
          <AppText style={styles.symbolText}>{item.symbol}-PERP</AppText>
          <View style={[styles.sidePill, isLong ? styles.longPill : styles.shortPill]}>
            <AppText style={[styles.sideText, isLong ? styles.longText : styles.shortText]}>
              {isLong ? 'LONG' : 'SHORT'}
              {item.leverage ? ` ${item.leverage}x` : ''}
            </AppText>
          </View>
        </View>

        <AppText style={styles.metaText} numberOfLines={1}>
          Entry {formatPrice(item.entryPrice)}
          {item.markPrice > 0 ? ` • Mark ${formatPrice(item.markPrice)}` : ''}
          {` • ${item.sizeBase.toFixed(2)}`}
        </AppText>
      </View>

      <View style={styles.rightCol}>
        <AppText style={styles.valueText}>${item.notionalUsd.toFixed(2)}</AppText>
        <AppText style={[styles.pnlText, { color: pnlPositive ? '#27C840' : '#FF4B4B' }]}>
          {pnlPositive ? '+' : '-'}${Math.abs(item.unrealizedPnlUsd).toFixed(2)}
        </AppText>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  pressed: {
    opacity: 0.78,
  },
  badgeBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  badgeText: {
    fontFamily: Fonts.displayBold,
    fontSize: 12,
    color: palette.white,
  },
  middleCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  symbolText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: palette.white,
  },
  sidePill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  longPill: {
    backgroundColor: 'rgba(39, 200, 64, 0.16)',
  },
  shortPill: {
    backgroundColor: 'rgba(255, 75, 75, 0.16)',
  },
  sideText: {
    fontFamily: Fonts.displayBold,
    fontSize: 10.5,
  },
  longText: {
    color: '#27C840',
  },
  shortText: {
    color: '#FF4B4B',
  },
  metaText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  valueText: {
    fontFamily: Fonts.displayBold,
    fontSize: 15,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  pnlText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
});
