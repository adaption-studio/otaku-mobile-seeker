import { useRouter } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { TokenDescriptionCard } from '@/features/token-details/components/TokenDescriptionCard';
import { TokenDetailsHeader } from '@/features/token-details/components/TokenDetailsHeader';
import { TokenPriceChart } from '@/features/token-details/components/TokenPriceChart';
import { TokenPriceSection } from '@/features/token-details/components/TokenPriceSection';
import { PerpDetailTabs } from '../components/PerpDetailTabs';
import { PerpMarketStatsCard } from '../components/PerpMarketStatsCard';
import { PerpOrderModal } from '../components/PerpOrderModal';
import { PerpOrderbookCard } from '../components/PerpOrderbookCard';
import { PerpTransactionsList } from '../components/PerpTransactionsList';
import type { PerpDetailTab, PerpTimeframe } from '../domain/perpTypes';
import { usePerpMarket } from '../hooks/usePerpMarket';

const PERP_TIMEFRAMES: readonly PerpTimeframe[] = ['LIVE', '15M', '1H', '4H', '1D', '1W'];

const FALLBACK_ICON = require('@/assets/home-screen/token/random-token.png');

type PerpMarketScreenProps = {
  symbol: string;
};

export const PerpMarketScreen = memo(function PerpMarketScreen({
  symbol: rawSymbol,
}: PerpMarketScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<PerpDetailTab>('orderbook');

  const {
    symbol,
    market,
    orderbook,
    trades,
    livePrices,
    liveCandles,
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

  const isPositive = currentChangePercent >= 0;
  const iconSource = market?.logoUri ? { uri: market.logoUri } : FALLBACK_ICON;

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <TokenDetailsHeader
        name={market?.name ?? symbol}
        ticker={`${symbol}-PERP`}
        icon={iconSource}
        onBack={handleBack}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 96 }]}
        showsVerticalScrollIndicator={false}
      >
        <TokenPriceSection
          priceUsd={currentPrice}
          changePercent={currentChangePercent}
          changeAmountUsd={currentChangeAmount}
        />

        <TokenPriceChart
          data={livePrices}
          candles={liveCandles}
          isPositive={isPositive}
          isLoading={isChartLoading}
          chartMode={chartMode}
          onToggleChartMode={setChartMode}
          onScrub={setScrubbedPrice}
          onScrubEnd={() => setScrubbedPrice(null)}
        />

        {/* Timeframe Selector */}
        <View style={styles.timeframeRow}>
          {PERP_TIMEFRAMES.map((tf) => {
            const active = tf === timeframe;

            return (
              <Pressable
                key={tf}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setTimeframe(tf)}
                style={[styles.tfPill, active && styles.tfPillActive]}
              >
                <AppText style={[styles.tfText, active && styles.tfTextActive]}>
                  {tf === 'LIVE' ? '• LIVE' : tf}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <PerpDetailTabs activeTab={activeTab} onSelectTab={setActiveTab} />

        {activeTab === 'orderbook' ? (
          <PerpOrderbookCard orderbook={orderbook} isLive={isRealtimeConnected} />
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
        ) : null}
      </ScrollView>

      {/* Bottom Sticky Long / Short Action Bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 4,
  },
  timeframeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    marginTop: 12,
    marginBottom: 18,
  },
  tfPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  tfPillActive: {
    backgroundColor: '#2A2A2A',
  },
  tfText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  tfTextActive: {
    color: palette.white,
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
    opacity: 0.82,
  },
});
