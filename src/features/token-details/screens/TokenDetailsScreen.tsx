import { memo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { TokenActionButtons } from '../components/TokenActionButtons';
import { TokenAiReviewCard } from '../components/TokenAiReviewCard';
import { TokenDescriptionCard } from '../components/TokenDescriptionCard';
import { TokenDetailsHeader } from '../components/TokenDetailsHeader';
import { TokenPriceChart } from '../components/TokenPriceChart';
import { TokenPriceSection } from '../components/TokenPriceSection';
import { TokenSocialLinks } from '../components/TokenSocialLinks';
import { TokenStatsGridCard } from '../components/TokenStatsGridCard';
import { TokenTimeframeSelector } from '../components/TokenTimeframeSelector';
import { useTokenDetails } from '../hooks/useTokenDetails';

type TokenDetailsScreenProps = {
  tokenId: string;
};

export const TokenDetailsScreen = memo(function TokenDetailsScreen({
  tokenId,
}: TokenDetailsScreenProps) {
  const insets = useSafeAreaInsets();

  const {
    token,
    isBookmarked,
    isChartLoading,
    activeTimeframe,
    setActiveTimeframe,
    chartMode,
    setChartMode,
    activeHistory,
    activeCandles,
    currentPrice,
    currentChangePercent,
    currentChangeAmount,
    setScrubbedPrice,
    handleGoBack,
    handleToggleBookmark,
    handleTrade,
    handleAskAi,
    handleOpenLink,
  } = useTokenDetails(tokenId);

  const isPositive = currentChangePercent >= 0;

  return (
    <AppScreen
      edges={[]}
      style={[styles.screen, { paddingTop: insets.top + 8 }]}
    >
      {/* Header */}
      <TokenDetailsHeader
        name={token.name}
        ticker={token.ticker}
        icon={token.icon}
        isBookmarked={isBookmarked}
        onBack={handleGoBack}
        onToggleBookmark={handleToggleBookmark}
      />

      {/* Main scrollable body */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 90 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Big price and change */}
        <TokenPriceSection
          priceUsd={currentPrice}
          changePercent={currentChangePercent}
          changeAmountUsd={currentChangeAmount}
        />

        {/* Dynamic Skia Chart */}
        <TokenPriceChart
          data={activeHistory}
          candles={activeCandles}
          isPositive={isPositive}
          isLoading={isChartLoading}
          chartMode={chartMode}
          onToggleChartMode={setChartMode}
          onScrub={setScrubbedPrice}
          onScrubEnd={() => setScrubbedPrice(null)}
        />

        {/* Timeframe pills */}
        <TokenTimeframeSelector
          activeTimeframe={activeTimeframe}
          onSelectTimeframe={setActiveTimeframe}
        />

        {/* Basic info section header */}
        <View style={styles.sectionHeader}>
          <AppText style={styles.sectionTitle}>Basic info</AppText>
        </View>

        {/* Description Card (Squircle) */}
        <TokenDescriptionCard description={token.description} />

        {/* Quick AI Review Card (Squircle) */}
        <TokenAiReviewCard reviewText={token.quickAiReview} />

        {/* Metrics Grid Card (Squircle) */}
        <TokenStatsGridCard stats={token.stats} timeframe={activeTimeframe} />

        {/* Social Links Row */}
        <TokenSocialLinks
          socials={token.socials}
          onOpenLink={handleOpenLink}
        />
      </ScrollView>

      {/* Bottom Floating Action Buttons */}
      <View
        style={[
          styles.bottomBar,
          { bottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <TokenActionButtons onAskAi={handleAskAi} onTrade={handleTrade} />
      </View>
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
  sectionHeader: {
    paddingHorizontal: 25,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    lineHeight: 18,
    color: palette.white,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
});
