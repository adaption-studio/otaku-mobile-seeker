import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictionHoldingItem } from '../domain/portfolioTypes';

type PredictionHoldingItemRowProps = {
  item: PredictionHoldingItem;
  onPress: (item: PredictionHoldingItem) => void;
};

export const PredictionHoldingItemRow = memo(function PredictionHoldingItemRow({
  item,
  onPress,
}: PredictionHoldingItemRowProps) {
  const isYes = item.side === 'yes';
  const hasValue = item.valueUsd !== undefined && Number.isFinite(item.valueUsd);
  const hasPnl = item.pnlUsd !== undefined && Number.isFinite(item.pnlUsd);
  const pnlPositive = (item.pnlUsd ?? 0) >= 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title} ${item.side.toUpperCase()} ${item.shares} shares`}
      onPress={() => onPress(item)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {item.imageUrl ? (
        <Image
          source={{ uri: item.imageUrl }}
          style={styles.icon}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
      ) : (
        <View style={styles.iconFallback}>
          <Ionicons name="stats-chart" size={18} color="#FFFFFF" />
        </View>
      )}

      <View style={styles.middleCol}>
        <AppText style={styles.title} numberOfLines={1} ellipsizeMode="tail">
          {item.title}
        </AppText>
        <View style={styles.metaRow}>
          <View style={[styles.sidePill, isYes ? styles.yesPill : styles.noPill]}>
            <AppText style={[styles.sideText, isYes ? styles.yesText : styles.noText]}>
              {isYes ? 'YES' : 'NO'}
            </AppText>
          </View>
          <AppText style={styles.sharesText}>{item.shares} shares</AppText>
          {item.claimable && !item.claimed ? (
            <View style={styles.claimPill}>
              <AppText style={styles.claimText}>Claimable</AppText>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.rightCol}>
        <AppText style={styles.valueText}>
          {hasValue ? `$${(item.valueUsd ?? 0).toFixed(2)}` : '--'}
        </AppText>
        {hasPnl ? (
          <AppText style={[styles.pnlText, { color: pnlPositive ? '#27C840' : '#FF4B4B' }]}>
            {pnlPositive ? '+' : '-'}${Math.abs(item.pnlUsd ?? 0).toFixed(2)}
          </AppText>
        ) : null}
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
  icon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#262626',
    flexShrink: 0,
  },
  iconFallback: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  middleCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: palette.white,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sidePill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  yesPill: {
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
  },
  noPill: {
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
  },
  sideText: {
    fontFamily: Fonts.displayBold,
    fontSize: 10.5,
  },
  yesText: {
    color: '#4ADE80',
  },
  noText: {
    color: '#F87171',
  },
  sharesText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  claimPill: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  claimText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 10.5,
    color: '#60A5FA',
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
