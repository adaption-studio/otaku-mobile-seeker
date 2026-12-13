import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictMarket } from '../domain/discoverTypes';
import { LIVE_CARD_WIDTH, LivePredictCard } from './LivePredictCard';

type PredictLiveCarouselProps = {
  markets: PredictMarket[];
  showingAllLive: boolean;
  onPressMarket: (marketId: string) => void;
  onToggleSeeAll: () => void;
};

/** Horizontal "Live now [N]  See all" prediction markets shelf. */
export const PredictLiveCarousel = memo(function PredictLiveCarousel({
  markets,
  showingAllLive,
  onPressMarket,
  onToggleSeeAll,
}: PredictLiveCarouselProps) {
  if (markets.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <AppText style={styles.heading}>Live now</AppText>
          <View style={styles.countBadge}>
            <AppText style={styles.countText}>{markets.length}</AppText>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={showingAllLive ? 'Show trending markets' : 'See all live markets'}
          hitSlop={10}
          onPress={onToggleSeeAll}
          style={({ pressed }) => [styles.seeAllButton, pressed && styles.pressed]}
        >
          <AppText style={styles.seeAllText}>
            {showingAllLive ? 'Show trending' : 'See all'}
          </AppText>
        </Pressable>
      </View>

      {!showingAllLive ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={LIVE_CARD_WIDTH + 12}
          snapToAlignment="start"
          contentContainerStyle={styles.scrollContent}
        >
          {markets.map((market) => (
            <LivePredictCard
              key={market.id}
              market={market}
              onPressMarket={onPressMarket}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    gap: 12,
    marginBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    minHeight: 44,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heading: {
    fontFamily: Fonts.displayBold,
    fontSize: 19,
    lineHeight: 24,
    color: '#FFFFFF',
  },
  countBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 7,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.78)',
    fontVariant: ['tabular-nums'],
  },
  seeAllButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: 12,
  },
  seeAllText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.56)',
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 12,
  },
  pressed: {
    opacity: 0.7,
  },
});
