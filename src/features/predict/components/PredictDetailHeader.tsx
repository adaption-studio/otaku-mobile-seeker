import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { ExtendedPredictMarketDetail } from '../domain/predictTypes';

type PredictDetailHeaderProps = {
  market: ExtendedPredictMarketDetail;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onBack: () => void;
};

export const PredictDetailHeader = memo(function PredictDetailHeader({
  market,
  isFavorite,
  onToggleFavorite,
  onBack,
}: PredictDetailHeaderProps) {
  const handleShare = useCallback(() => {
    void Share.share({
      message: `Check out "${market.title}" prediction market on Otaku!`,
    });
  }, [market.title]);

  const renderBadgeIcon = () => {
    if (market.badgeType === 'bitcoin') {
      return (
        <View style={[styles.badgeCircle, styles.bitcoinBadge]}>
          <AppText style={styles.bitcoinSymbol}>B</AppText>
        </View>
      );
    }

    if (market.badgeType === 'crypto') {
      return (
        <View style={[styles.badgeCircle, styles.genericBadge]}>
          <Ionicons name="trending-up" size={18} color="#FFFFFF" />
        </View>
      );
    }

    return (
      <View style={[styles.badgeCircle, styles.genericBadge]}>
        <Ionicons name="stats-chart" size={18} color="#FFFFFF" />
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Drag Indicator */}
      <View style={styles.dragHandleContainer}>
        <View style={styles.dragHandle} />
      </View>

      {/* Navigation & Action Bar */}
      <View style={styles.navRow}>
        <View style={styles.leftNavGroup}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onBack}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
          </Pressable>

          {renderBadgeIcon()}
        </View>

        <View style={styles.rightNavGroup}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            onPress={onToggleFavorite}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Ionicons
              name={isFavorite ? 'heart' : 'heart-outline'}
              size={20}
              color={isFavorite ? '#EF4444' : '#FFFFFF'}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share market"
            onPress={handleShare}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Ionicons name="share-outline" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* Header Info Block */}
      <View style={styles.infoBlock}>
        {market.isPriceMarket ? (
          <>
            <AppText style={styles.categoryLabel}>{market.category}</AppText>
            <View style={styles.priceTitleRow}>
              <AppText style={styles.cryptoTitle}>{market.title}</AppText>
              <Ionicons name="chevron-down" size={18} color="rgba(255, 255, 255, 0.7)" />
            </View>
            <AppText style={styles.priceValue}>{market.currentPrice}</AppText>
            <View style={styles.cryptoMetaRow}>
              <AppText style={styles.priceDiff}>{market.priceChangeDiff}</AppText>
              {market.countdownSeconds !== undefined ? (
                <AppSquircle
                  borderRadius={12}
                  borderSmoothing={1}
                  backgroundColor="#202020"
                  style={styles.countdownPill}
                >
                  <Ionicons name="hourglass-outline" size={13} color="rgba(255, 255, 255, 0.7)" />
                  <AppText style={styles.countdownText}>
                    {Math.floor(market.countdownSeconds / 60)
                      .toString()
                      .padStart(2, '0')}
                    :{(market.countdownSeconds % 60).toString().padStart(2, '0')}
                  </AppText>
                </AppSquircle>
              ) : null}
            </View>
          </>
        ) : (
          <>
            <AppText style={styles.titleText}>{market.title}</AppText>
            <AppText style={styles.subtitleText}>{market.resolutionDateStr}</AppText>
          </>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  dragHandleContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  leftNavGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rightNavGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#202020',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
  badgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bitcoinBadge: {
    backgroundColor: '#F7931A',
  },
  bitcoinSymbol: {
    fontFamily: Fonts.displayBold,
    fontSize: 22,
    color: '#FFFFFF',
  },
  elephantBadge: {
    backgroundColor: '#DC2626',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  genericBadge: {
    backgroundColor: '#3B82F6',
  },
  infoBlock: {
    gap: 4,
  },
  categoryLabel: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  titleText: {
    fontFamily: Fonts.bold,
    fontSize: 26,
    lineHeight: 32,
    color: palette.white,
  },
  subtitleText: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.6)',
    marginTop: 2,
  },
  priceTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cryptoTitle: {
    fontFamily: Fonts.bold,
    fontSize: 24,
    color: palette.white,
  },
  priceValue: {
    fontFamily: Fonts.displayBold,
    fontSize: 32,
    lineHeight: 38,
    color: palette.white,
    marginTop: 2,
  },
  cryptoMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  priceDiff: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: '#22C55E',
  },
  countdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countdownText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
  },
});
