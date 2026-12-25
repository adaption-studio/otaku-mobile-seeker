import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictMarket } from '../domain/discoverTypes';
import { PredictLiveSparkline } from './PredictLiveSparkline';
import { PredictMarketAvatar } from './PredictMarketAvatar';

export const LIVE_CARD_WIDTH = 290;

const SPARKLINE_ACCENTS: Record<PredictMarket['category'], string> = {
  Crypto: '#F59E0B',
  Politics: '#3B82F6',
  Sports: '#22C55E',
  Culture: '#A855F7',
  Esports: '#EF4444',
  Economics: '#14B8A6',
  Tech: '#06B6D4',
  Finance: '#10B981',
  Weather: '#38BDF8',
  Mentions: '#EC4899',
};

type LivePredictCardProps = {
  market: PredictMarket;
  onPressMarket: (marketId: string) => void;
};

/** Horizontal Live prediction market card matching the dark reference layout. */
export const LivePredictCard = memo(function LivePredictCard({
  market,
  onPressMarket,
}: LivePredictCardProps) {
  const leadOutcome = market.outcomes[0];
  const secondOutcome = market.outcomes[1];
  const sparkAccent = SPARKLINE_ACCENTS[market.category];
  const subtitleParts: string[] = [];

  if (market.volumeUsd) {
    subtitleParts.push(`Vol ${market.volumeUsd}`);
  }

  if (market.outcomesCount !== undefined && market.outcomesCount > 2) {
    subtitleParts.push(`${market.outcomesCount} outcomes`);
  } else if (market.expiryDate) {
    subtitleParts.push(market.expiryDate);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${market.title} live market`}
      onPress={() => onPressMarket(leadOutcome?.marketId ?? market.id)}
      style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
    >
      <AppSquircle
        borderRadius={22}
        borderSmoothing={1}
        backgroundColor="#222222"
        borderWidth={1}
        borderColor="rgba(255, 255, 255, 0.08)"
        style={styles.card}
      >
        <View style={styles.topRow}>
          <View style={styles.topLeft}>
            <PredictMarketAvatar
              imageUrl={market.imageUrl}
              category={market.category}
              size={34}
              borderRadius={17}
            />
            <View style={styles.liveBadge}>
              <AppText style={styles.liveBadgeText}>LIVE</AppText>
            </View>
          </View>

          <View style={styles.providerBadge}>
            <Ionicons name="time-outline" size={12} color="rgba(255, 255, 255, 0.50)" />
            <AppText style={styles.providerText}>{market.provider ?? 'Jupiter'}</AppText>
          </View>
        </View>

        <View style={styles.titleBlock}>
          <AppText style={styles.title} numberOfLines={2}>
            {market.title}
          </AppText>
          {subtitleParts.length > 0 ? (
            <AppText style={styles.subtitle} numberOfLines={1}>
              {subtitleParts.join(' · ')}
            </AppText>
          ) : null}
        </View>

        <View style={styles.sparkContainer}>
          <PredictLiveSparkline
            seedId={market.id}
            probabilityPercent={leadOutcome?.probabilityPercent ?? 50}
            accentColor={sparkAccent}
            width={LIVE_CARD_WIDTH - 32}
            height={40}
          />
        </View>

        <View style={styles.bottomPills}>
          {leadOutcome ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${leadOutcome.name} ${leadOutcome.probabilityPercent}%`}
              onPress={() => onPressMarket(leadOutcome.marketId ?? market.id)}
              style={({ pressed }) => [styles.outcomePill, styles.yesPill, pressed && styles.pressed]}
            >
              <AppText style={styles.pillName} numberOfLines={1}>
                {leadOutcome.name}
              </AppText>
              <AppText style={styles.yesPct}>{leadOutcome.probabilityPercent}%</AppText>
            </Pressable>
          ) : null}

          {secondOutcome ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${secondOutcome.name} ${secondOutcome.probabilityPercent}%`}
              onPress={() => onPressMarket(secondOutcome.marketId ?? market.id)}
              style={({ pressed }) => [styles.outcomePill, styles.noPill, pressed && styles.pressed]}
            >
              <AppText style={styles.pillName} numberOfLines={1}>
                {secondOutcome.name}
              </AppText>
              <AppText style={styles.noPct}>{secondOutcome.probabilityPercent}%</AppText>
            </Pressable>
          ) : null}
        </View>
      </AppSquircle>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pressable: {
    width: LIVE_CARD_WIDTH,
  },
  card: {
    padding: 16,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveBadge: {
    backgroundColor: 'rgba(59, 130, 246, 0.16)',
    borderRadius: 100,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  liveBadgeText: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.4,
    color: '#60A5FA',
  },
  providerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  providerText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.50)',
  },
  titleBlock: {
    gap: 4,
    minHeight: 56,
  },
  title: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 16,
    lineHeight: 21,
    color: '#FFFFFF',
  },
  subtitle: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.48)',
  },
  sparkContainer: {
    marginVertical: 2,
  },
  bottomPills: {
    flexDirection: 'row',
    gap: 8,
  },
  outcomePill: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    borderWidth: 1,
  },
  yesPill: {
    backgroundColor: 'rgba(34, 197, 94, 0.11)',
    borderColor: 'rgba(34, 197, 94, 0.18)',
  },
  noPill: {
    backgroundColor: 'rgba(239, 68, 68, 0.11)',
    borderColor: 'rgba(239, 68, 68, 0.18)',
  },
  pillName: {
    flex: 1,
    fontFamily: Fonts.displayMedium,
    fontSize: 12.5,
    color: '#E5E5E5',
  },
  yesPct: {
    fontFamily: Fonts.displayBold,
    fontSize: 12.5,
    color: '#4ADE80',
    fontVariant: ['tabular-nums'],
  },
  noPct: {
    fontFamily: Fonts.displayBold,
    fontSize: 12.5,
    color: '#F87171',
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.9,
  },
});
