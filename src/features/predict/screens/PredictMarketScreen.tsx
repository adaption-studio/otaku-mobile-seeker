import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { memo, useCallback } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { PredictAboutMarket } from '../components/PredictAboutMarket';
import { PredictDetailHeader } from '../components/PredictDetailHeader';
import { PredictMultiLineChart } from '../components/PredictMultiLineChart';
import { PredictOrderModal } from '../components/PredictOrderModal';
import { PredictOutcomeRow } from '../components/PredictOutcomeRow';
import { PredictStickyBottomBar } from '../components/PredictStickyBottomBar';
import { PredictTimeframeSelector } from '../components/PredictTimeframeSelector';
import { usePredictMarketDetail } from '../hooks/usePredictMarketDetail';

type PredictMarketScreenProps = {
  marketId: string;
};

const DEFAULT_VISIBLE_OUTCOMES = 3;

export const PredictMarketScreen = memo(function PredictMarketScreen({
  marketId,
}: PredictMarketScreenProps) {
  const router = useRouter();

  const {
    market,
    selectedTimeframe,
    activeChartData,
    isFavorite,
    isLoading,
    isSubmitting,
    error,
    orderError,
    isExpanded,
    selectedOutcome,
    isOrderModalVisible,
    toggleExpand,
    toggleFavorite,
    selectTimeframe,
    openOrderModal,
    closeOrderModal,
    submitOrder,
    refresh,
  } = usePredictMarketDetail(marketId);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/discover');
    }
  }, [router]);

  if (isLoading && !market) {
    return (
      <AppScreen edges={['top']} style={styles.screen}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      </AppScreen>
    );
  }

  if (error && !market) {
    return (
      <AppScreen edges={['top']} style={styles.screen}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
          <AppText style={styles.errorTitle}>Unable to load market</AppText>
          <AppText style={styles.errorMessage}>{error}</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry loading market"
            onPress={refresh}
            style={styles.retryButton}
          >
            <AppText style={styles.retryButtonText}>Retry</AppText>
          </Pressable>
        </View>
      </AppScreen>
    );
  }

  if (!market) {
    return null;
  }

  const hasMoreOutcomes = market.outcomes.length > DEFAULT_VISIBLE_OUTCOMES;

  const displayedOutcomes = isExpanded
    ? market.outcomes
    : market.outcomes.slice(0, DEFAULT_VISIBLE_OUTCOMES);

  const hiddenCount = market.outcomes.length - DEFAULT_VISIBLE_OUTCOMES;

  return (
    <AppScreen edges={['top']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={refresh} tintColor="#FFFFFF" />
        }
      >
        {/* Header: Drag handle, back, badge, title, subtitle / price, heart & share */}
        <PredictDetailHeader
          market={market}
          isFavorite={isFavorite}
          onToggleFavorite={toggleFavorite}
          onBack={handleBack}
        />

        {/* Probability or price chart with right-edge percentage tags */}
        {activeChartData ? (
          <PredictMultiLineChart
            chartData={activeChartData}
            outcomes={market.outcomes}
            isPriceMarket={market.isPriceMarket}
            priceTarget={market.priceTarget}
          />
        ) : null}

        {/* Timeframe pill selector (1D, 1W, 1M, ALL / LIVE, 15M, etc.) */}
        <PredictTimeframeSelector
          timeframes={market.timeframes}
          selected={selectedTimeframe}
          onSelect={selectTimeframe}
          showIndicators={market.isPriceMarket}
        />

        {/* "Make a Prediction" section */}
        <View style={styles.sectionHeader}>
          <AppText style={styles.sectionTitle}>Make a Prediction</AppText>
        </View>

        <View style={styles.outcomesList}>
          {displayedOutcomes.map((outcome) => (
            <PredictOutcomeRow key={outcome.id} outcome={outcome} onSelect={openOrderModal} />
          ))}

          {hasMoreOutcomes && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isExpanded ? 'Collapse outcomes' : `See ${hiddenCount} more outcomes`
              }
              onPress={toggleExpand}
              style={styles.seeMoreButton}
            >
              <AppText style={styles.seeMoreText}>
                {isExpanded ? 'See less' : `See ${hiddenCount} more`}
              </AppText>
              <Ionicons
                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                size={14}
                color="rgba(255, 255, 255, 0.6)"
              />
            </Pressable>
          )}
        </View>

        {/* About this Market & 24h Volume */}
        <PredictAboutMarket
          description={market.description}
          volume24hUsd={market.volume24hUsd}
          disclaimer={market.disclaimer}
        />
      </ScrollView>

      {/* Floating Sticky Bottom Bar with dual prediction pills */}
      <PredictStickyBottomBar outcomes={market.outcomes} onSelectOutcome={openOrderModal} />

      {/* Prediction Order Bottom Sheet Modal */}
      <PredictOrderModal
        visible={isOrderModalVisible}
        marketId={market.id}
        outcome={selectedOutcome}
        marketTitle={market.title}
        isSubmitting={isSubmitting}
        error={orderError}
        onClose={closeOrderModal}
        onConfirm={submitOrder}
      />
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0D0D0E',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  errorTitle: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: palette.white,
  },
  errorMessage: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.65)',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: '#262626',
    borderRadius: 20,
  },
  retryButtonText: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  sectionHeader: {
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: palette.white,
  },
  outcomesList: {
    marginBottom: 8,
  },
  seeMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 6,
  },
  seeMoreText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.65)',
  },
});
