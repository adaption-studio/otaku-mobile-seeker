import { useRouter } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppListSkeleton } from '@/design/components/AppListSkeleton';
import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { TabContentFade } from '@/design/components/TabContentFade';
import { Fonts } from '@/design/foundations/fonts';
import { TokenDescriptionCard } from '@/features/token-details/components/TokenDescriptionCard';
import { TokenDetailsHeader } from '@/features/token-details/components/TokenDetailsHeader';
import { TokenPriceSection } from '@/features/token-details/components/TokenPriceSection';
import { PerpDetailTabs } from '../components/PerpDetailTabs';
import { PerpMarketStatsCard } from '../components/PerpMarketStatsCard';
import { PerpOrderbookCard } from '../components/PerpOrderbookCard';
import { PerpOrderModal } from '../components/PerpOrderModal';
import { PerpTradingChart } from '../components/PerpTradingChart';
import { PerpTransactionsList } from '../components/PerpTransactionsList';
import type { PerpDetailTab } from '../domain/perpTypes';
import { usePerpMarket } from '../hooks/usePerpMarket';

const FALLBACK_ICON = require('@/assets/home-screen/token/random-token.png');

type PerpMarketScreenProps = {
  readonly symbol: string;
};

export const PerpMarketScreen = memo(function PerpMarketScreen({
  symbol: rawSymbol,
}: PerpMarketScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<PerpDetailTab>('chart');

  const {
    symbol,
    market,
    orderbook,
    trades,
    livePrices,
    liveCandles,
    liveCandleTimestamps,
    timeframe,
    setTimeframe,
    chartMode,
    setChartMode,
    isChartLoading,
    isRealtimeConnected,
    currentPrice,
    currentChangePercent,
    currentChangeAmount,
    setScrubbedPrice,
    orderSheetSide,
    usdcBalance,
    openOrderSheet,
    closeOrderSheet,
  } = usePerpMarket(rawSymbol);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/discover');
    }
  }, [router]);

  const handleScrubEnd = useCallback(() => {
    setScrubbedPrice(null);
  }, [setScrubbedPrice]);

  const isPositive = currentChangePercent >= 0;
  const iconSource = market?.logoUri ? { uri: market.logoUri } : FALLBACK_ICON;
  const bestBid = orderbook?.bids[0]?.price ?? null;
  const bestAsk = orderbook?.asks[0]?.price ?? null;
  const liveAnchorPrice = bestBid ?? market?.markPrice ?? currentPrice;
  const bottomBarPadding = Math.max(insets.bottom, 14);
  const bottomBarClearance = bottomBarPadding + 64;

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 6 }]}>
      <TokenDetailsHeader
        name={market?.name ?? symbol}
        ticker={`${symbol}-PERP`}
        icon={iconSource}
        onBack={handleBack}
      />

      <TokenPriceSection
        priceUsd={currentPrice}
        changePercent={currentChangePercent}
        changeAmountUsd={currentChangeAmount}
      />

      <PerpDetailTabs activeTab={activeTab} onSelectTab={setActiveTab} />

      {activeTab === 'chart' ? (
        <TabContentFade
          key="perp-tab:chart"
          style={[styles.fullChartBody, { paddingBottom: bottomBarClearance }]}
        >
          <PerpTradingChart
            symbol={symbol}
            marketName={market?.name ?? `${symbol} Perpetual`}
            prices={livePrices}
            candles={liveCandles}
            timestamps={liveCandleTimestamps}
            livePrice={liveAnchorPrice > 0 ? liveAnchorPrice : currentPrice}
            bestBid={bestBid}
            bestAsk={bestAsk}
            isPositive={isPositive}
            isLoading={isChartLoading}
            timeframe={timeframe}
            onSelectTimeframe={setTimeframe}
            chartMode={chartMode}
            onToggleChartMode={setChartMode}
            onScrub={setScrubbedPrice}
            onScrubEnd={handleScrubEnd}
          />
        </TabContentFade>
      ) : (
        <TabContentFade key={`perp-tab:${activeTab}`} style={styles.scrollView}>
          <ScrollView
            key={`perp-scroll:${activeTab}`}
            style={styles.scrollView}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomBarClearance + 20 }]}
            showsVerticalScrollIndicator={false}
          >
            {activeTab === 'orderbook' ? (
              <PerpOrderbookCard
                orderbook={orderbook}
                symbol={symbol}
                isLive={isRealtimeConnected}
              />
            ) : activeTab === 'transactions' ? (
              <PerpTransactionsList
                symbol={symbol}
                trades={trades}
                isLive={isRealtimeConnected}
              />
            ) : market ? (
              <>
                <TokenDescriptionCard description={market.description} />
                <PerpMarketStatsCard market={market} />
              </>
            ) : (
              <View style={styles.infoSkeletonWrap}>
                <AppListSkeleton rows={3} rowHeight={68} borderRadius={16} />
              </View>
            )}
          </ScrollView>
        </TabContentFade>
      )}

      {/* Bottom Sticky Long / Short Action Bar */}
      <View style={[styles.bottomBar, { paddingBottom: bottomBarPadding }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Long ${symbol}`}
          onPress={() => openOrderSheet('long')}
          style={({ pressed }) => [styles.actionBtn, styles.longBtn, pressed && styles.pressed]}
        >
          <AppText style={styles.actionText}>Long</AppText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Short ${symbol}`}
          onPress={() => openOrderSheet('short')}
          style={({ pressed }) => [styles.actionBtn, styles.shortBtn, pressed && styles.pressed]}
        >
          <AppText style={styles.actionText}>Short</AppText>
        </Pressable>
      </View>

      {market && orderSheetSide !== null ? (
        <PerpOrderModal
          visible
          side={orderSheetSide}
          market={market}
          availableUsdc={usdcBalance}
          onClose={closeOrderSheet}
        />
      ) : null}
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  fullChartBody: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 2,
  },
  infoSkeletonWrap: {
    paddingHorizontal: 19,
    paddingTop: 8,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 19,
    paddingTop: 10,
    backgroundColor: 'rgba(26, 26, 26, 0.94)',
  },
  actionBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  longBtn: {
    backgroundColor: '#27C840',
  },
  shortBtn: {
    backgroundColor: '#FF4B4B',
  },
  actionText: {
    fontFamily: Fonts.displayBold,
    fontSize: 16,
    color: '#0D0D0E',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
