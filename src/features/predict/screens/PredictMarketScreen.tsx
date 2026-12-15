import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppListSkeleton } from '@/design/components/AppListSkeleton';
import { AppScreen } from '@/design/components/AppScreen';
import { AppSkeleton } from '@/design/components/AppSkeleton';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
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

const DEFAULT_VISIBLE_OUTCOMES = 6;

type PredictDetailTab = 'outcomes' | 'about';

export const PredictMarketScreen = memo(function PredictMarketScreen({
  marketId,
}: PredictMarketScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [detailTab, setDetailTab] = useState<PredictDetailTab>('outcomes');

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
        <View style={styles.skeletonContainer}>
          <AppSkeleton
            isLoading={true}
            containerStyle={styles.skeletonHeader}
            layout={[
              { width: 40, height: 40, borderRadius: 20 },
              { width: 200, height: 22, borderRadius: 8 },
              { width: 40, height: 40, borderRadius: 20 },
            ]}
          />
          <AppSkeleton
            isLoading={true}
            layout={[{ width: '100%', height: 190, borderRadius: 18 }]}
          />
          <AppSkeleton
            isLoading={true}
            containerStyle={styles.skeletonTabs}
            layout={[
              { width: 76, height: 26, borderRadius: 13 },
              { width: 64, height: 26, borderRadius: 13 },
            ]}
          />
          <AppListSkeleton rows={4} rowHeight={76} borderRadius={18} />
        </View>
      </AppScreen>
    );
  }

  if (error && !market) {
    return (
      <AppScreen edges={['top']} style={styles.screen}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
          <AppText style={styles.errorTitle}>{t('predictUi.unableToLoad')}</AppText>
          <AppText style={styles.errorMessage}>{error}</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('networkActions.retry')}
            onPress={refresh}
            style={styles.retryButton}
          >
            <AppText style={styles.retryButtonText}>{t('networkActions.retry')}</AppText>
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
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 96 }]}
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

        {/* Top-3 Outcome Legend */}
        {market.outcomes.length > 0 ? (
          <View style={styles.legendRow}>
            {market.outcomes.slice(0, 3).map((outcome) => (
              <View key={outcome.id} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: outcome.color }]} />
                <AppText style={styles.legendName} numberOfLines={1}>
                  {outcome.name}
                </AppText>
                <AppText style={styles.legendPct}>
                  {outcome.probabilityPercent < 1 && outcome.probabilityPercent > 0
                    ? '<1%'
                    : `${Math.round(outcome.probabilityPercent)}%`}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}

        {/* Probability or price chart with right-edge percentage tags */}
        {activeChartData ? (
          <PredictMultiLineChart
            chartData={activeChartData}
            outcomes={market.outcomes}
            isPriceMarket={market.isPriceMarket}
            priceTarget={market.priceTarget}
          />
        ) : null}

        {/* Timeframe pill selector (1H, 6H, 1D, 1W, 1M, MAX) */}
        <PredictTimeframeSelector
          timeframes={market.timeframes}
          selected={selectedTimeframe}
          onSelect={selectTimeframe}
          showIndicators={market.isPriceMarket}
        />

        {/* Outcomes | About segmented tabs */}
        <View style={styles.tabBar}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: detailTab === 'outcomes' }}
            onPress={() => setDetailTab('outcomes')}
            style={[styles.tabItem, detailTab === 'outcomes' && styles.tabItemActive]}
          >
            <AppText style={[styles.tabLabel, detailTab === 'outcomes' && styles.tabLabelActive]}>
              {t('predictUi.outcomes')}
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: detailTab === 'about' }}
            onPress={() => setDetailTab('about')}
            style={[styles.tabItem, detailTab === 'about' && styles.tabItemActive]}
          >
            <AppText style={[styles.tabLabel, detailTab === 'about' && styles.tabLabelActive]}>
              {t('predictUi.about')}
            </AppText>
          </Pressable>
        </View>

        {detailTab === 'outcomes' ? (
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
                  {isExpanded
                    ? t('predictUi.seeLess')
                    : t('predictUi.seeMore', { count: hiddenCount })}
                </AppText>
                <Ionicons
                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color="rgba(255, 255, 255, 0.6)"
                />
              </Pressable>
            )}
          </View>
        ) : (
          <PredictAboutMarket
            description={market.description}
            volume24hUsd={market.volume24hUsd}
            resolutionDateStr={market.resolutionDateStr}
            providerLabel={market.providerLabel}
            disclaimer={market.disclaimer}
          />
        )}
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
    backgroundColor: '#1A1A1A',
  },
  scrollContent: {
    paddingBottom: 96,
  },
  skeletonContainer: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 18,
  },
  skeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skeletonTabs: {
    flexDirection: 'row',
    gap: 12,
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
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingHorizontal: 18,
    marginBottom: 4,
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '46%',
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  legendName: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.72)',
    flexShrink: 1,
  },
  legendPct: {
    fontFamily: Fonts.displayBold,
    fontSize: 12.5,
    color: palette.white,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    marginTop: 8,
    marginBottom: 14,
    gap: 22,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabItem: {
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: palette.white,
  },
  tabLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  tabLabelActive: {
    color: palette.white,
  },
  outcomesList: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 16,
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
