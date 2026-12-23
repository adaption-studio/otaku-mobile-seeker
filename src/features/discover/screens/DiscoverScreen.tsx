import { Ionicons } from '@expo/vector-icons';
import { LegendList } from '@legendapp/list/react-native';
import { useRouter } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { TabContentFade } from '@/design/components/TabContentFade';
import { TokenListSkeleton } from '@/design/components/TokenListSkeleton';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { DappCategoryTabs } from '../components/DappCategoryTabs';
import { DappListItem } from '../components/DappListItem';
import { DappListSkeleton } from '../components/DappListSkeleton';
import { DiscoverPerpListItem } from '../components/DiscoverPerpListItem';
import { DiscoverSearchBar } from '../components/DiscoverSearchBar';
import { DiscoverSectionTabs } from '../components/DiscoverSectionTabs';
import { DiscoverTokenListItem } from '../components/DiscoverTokenListItem';
import { PredictCategoryTabs } from '../components/PredictCategoryTabs';
import { PredictListSkeleton } from '../components/PredictListSkeleton';
import { PredictLiveCarousel } from '../components/PredictLiveCarousel';
import { PredictMarketCard } from '../components/PredictMarketCard';
import { TokenCategoryTabs } from '../components/TokenCategoryTabs';
import { discoverRepository } from '../data/discoverRepository';
import type {
  DappSite,
  DiscoverPerpMarket,
  DiscoverToken,
  PredictCategory,
  PredictMarket,
} from '../domain/discoverTypes';
import { useDiscover } from '../hooks/useDiscover';

export const DiscoverScreen = memo(function DiscoverScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [showingAllLive, setShowingAllLive] = useState(false);

  const {
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    clearSearch,
    tokenTab,
    setTokenTab,
    dappCategory,
    setDappCategory,
    predictCategory,
    setPredictCategory,
    tokens,
    perpMarkets,
    dapps,
    livePredictMarkets,
    predictMarkets,
    isLoading,
    isRefreshing,
    refresh,
  } = useDiscover();

  const handlePressToken = useCallback(
    (token: DiscoverToken) => {
      router.push({ pathname: '/token/[id]', params: { id: token.id } });
    },
    [router],
  );

  const handlePressPerp = useCallback(
    (perp: DiscoverPerpMarket) => {
      // SAFETY: Expo Router typegen will register the perp route
      router.push({
        pathname: '/perp/[id]',
        params: { id: perp.symbol.replace(/-PERP$/iu, '') },
      } as never);
    },
    [router],
  );

  const handlePressDapp = useCallback(
    (dapp: DappSite) => {
      void discoverRepository.recordDappVisit(dapp.id, dapp.url);
      router.push({ pathname: '/browser', params: { url: dapp.url } });
    },
    [router],
  );

  const navigateToPredictMarket = useCallback(
    (marketId: string) => {
      // SAFETY: Expo Router typegen will register the predict route
      router.push({ pathname: '/predict/[id]', params: { id: marketId } } as never);
    },
    [router],
  );

  const handlePressPredict = useCallback(
    (market: PredictMarket, targetMarketId?: string) => {
      navigateToPredictMarket(targetMarketId ?? market.id);
    },
    [navigateToPredictMarket],
  );

  const renderTokenItem = useCallback(
    ({ item, index }: { item: DiscoverToken; index: number }) => (
      <DiscoverTokenListItem token={item} rank={index + 1} onPress={handlePressToken} />
    ),
    [handlePressToken],
  );

  const renderPerpItem = useCallback(
    ({ item, index }: { item: DiscoverPerpMarket; index: number }) => (
      <DiscoverPerpListItem perp={item} rank={index + 1} onPress={handlePressPerp} />
    ),
    [handlePressPerp],
  );

  const renderDappItem = useCallback(
    ({ item }: { item: DappSite }) => <DappListItem dapp={item} onPress={handlePressDapp} />,
    [handlePressDapp],
  );

  const renderPredictItem = useCallback(
    ({ item }: { item: PredictMarket }) => (
      <View style={styles.predictItemWrapper}>
        <PredictMarketCard market={item} onPress={handlePressPredict} />
      </View>
    ),
    [handlePressPredict],
  );

  const toggleShowingAllLive = useCallback(() => {
    setShowingAllLive((prev) => !prev);
  }, []);

  const handleSelectPredictCategory = useCallback(
    (category: PredictCategory) => {
      setShowingAllLive(false);
      setPredictCategory(category);
    },
    [setPredictCategory],
  );

  const displayedPredictMarkets = showingAllLive ? livePredictMarkets : predictMarkets;

  const renderPredictHeader = useCallback(() => {
    if (livePredictMarkets.length === 0 && predictMarkets.length === 0) {
      return null;
    }

    return (
      <View style={styles.predictHeaderContainer}>
        <PredictLiveCarousel
          markets={livePredictMarkets}
          showingAllLive={showingAllLive}
          onPressMarket={navigateToPredictMarket}
          onToggleSeeAll={toggleShowingAllLive}
        />

        {!showingAllLive && predictMarkets.length > 0 ? (
          <View style={styles.trendingHeaderRow}>
            <AppText style={styles.trendingHeading}>{t('discoverUi.trending')}</AppText>
            <Ionicons name="chevron-forward" size={18} color="rgba(255, 255, 255, 0.52)" />
          </View>
        ) : null}
      </View>
    );
  }, [
    livePredictMarkets,
    predictMarkets.length,
    showingAllLive,
    navigateToPredictMarket,
    toggleShowingAllLive,
    t,
  ]);

  const tokenKeyExtractor = useCallback((item: DiscoverToken) => item.id, []);
  const perpKeyExtractor = useCallback((item: DiscoverPerpMarket) => item.id, []);
  const dappKeyExtractor = useCallback((item: DappSite) => item.id, []);
  const predictKeyExtractor = useCallback((item: PredictMarket) => item.id, []);

  const renderRankedEmpty = useCallback(
    (emptyLabel: string) => (
      <View style={styles.emptyContainer}>
        <AppText style={styles.emptyTitle}>{emptyLabel}</AppText>
        <AppText style={styles.emptySubtitle}>
          {searchQuery
            ? t('discoverUi.noResultsMatching', { query: searchQuery })
            : t('discoverUi.nothingToShow')}
        </AppText>
      </View>
    ),
    [searchQuery, t],
  );

  const renderTokensEmpty = useCallback(() => {
    if (tokenTab === 'bookmarked' && !searchQuery) {
      return (
        <View style={styles.emptyContainer}>
          <AppText style={styles.emptyTitle}>No bookmarked tokens yet</AppText>
          <AppText style={styles.emptySubtitle}>
            Tap the star on any token to save it here and show it in your home widget.
          </AppText>
        </View>
      );
    }

    return renderRankedEmpty(t('discoverUi.noTokensFound'));
  }, [renderRankedEmpty, searchQuery, t, tokenTab]);

  const renderPerpsEmpty = useCallback(
    () => renderRankedEmpty(t('discoverUi.noPerpsFound')),
    [renderRankedEmpty, t],
  );

  const renderDappsEmpty = useCallback(
    () => renderRankedEmpty(t('discoverUi.noDappsFound')),
    [renderRankedEmpty, t],
  );

  const renderPredictEmpty = useCallback(
    () => renderRankedEmpty(t('discoverUi.noPredictionsFound')),
    [renderRankedEmpty, t],
  );

  const bottomPadding = insets.bottom + 110;

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 12 }]}>
      <View style={styles.searchSection}>
        <DiscoverSearchBar value={searchQuery} onChangeText={setSearchQuery} onClear={clearSearch} />
      </View>

      <View style={styles.tabsSection}>
        <DiscoverSectionTabs activeSection={activeSection} onSelectSection={setActiveSection} />
      </View>

      {activeSection === 'tokens' ? (
        <View style={styles.listWrapper}>
          <TokenCategoryTabs activeTab={tokenTab} onSelectTab={setTokenTab} />

          {isLoading ? (
            <ScrollView
              style={styles.list}
              contentContainerStyle={[styles.listContent, { paddingBottom: bottomPadding }]}
              showsVerticalScrollIndicator={false}
              scrollEnabled={false}
            >
              <TokenListSkeleton rows={10} showRank />
            </ScrollView>
          ) : (
            <TabContentFade key={`tokens:${tokenTab}`} style={styles.listWrapper}>
              <LegendList
                key={`tokens-list:${tokenTab}`}
                style={styles.list}
                data={tokens}
                renderItem={renderTokenItem}
                keyExtractor={tokenKeyExtractor}
                getFixedItemSize={() => 66}
                estimatedItemSize={66}
                recycleItems={true}
                contentContainerStyle={[styles.listContent, { paddingBottom: bottomPadding }]}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={renderTokensEmpty}
                refreshControl={
                  <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={() => {
                      void refresh();
                    }}
                    tintColor="#FFFFFF"
                  />
                }
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
              />
            </TabContentFade>
          )}
        </View>
      ) : activeSection === 'perps' ? (
        <View style={styles.listWrapper}>
          {isLoading ? (
            <ScrollView
              style={styles.list}
              contentContainerStyle={[styles.listContent, { paddingBottom: bottomPadding }]}
              showsVerticalScrollIndicator={false}
              scrollEnabled={false}
            >
              <TokenListSkeleton rows={10} showRank />
            </ScrollView>
          ) : (
            <TabContentFade key="perps:ready" style={styles.listWrapper}>
              <LegendList
                key="perps-list"
                style={styles.list}
                data={perpMarkets}
                renderItem={renderPerpItem}
                keyExtractor={perpKeyExtractor}
                getFixedItemSize={() => 66}
                estimatedItemSize={66}
                recycleItems={true}
                contentContainerStyle={[styles.listContent, { paddingBottom: bottomPadding }]}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={renderPerpsEmpty}
                refreshControl={
                  <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={() => {
                      void refresh();
                    }}
                    tintColor="#FFFFFF"
                  />
                }
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
              />
            </TabContentFade>
          )}
        </View>
      ) : activeSection === 'dapps' ? (
        <>
          <DappCategoryTabs activeCategory={dappCategory} onSelectCategory={setDappCategory} />

          <View style={styles.listWrapper}>
            {isLoading ? (
              <ScrollView
                style={styles.list}
                contentContainerStyle={[styles.listContent, { paddingBottom: bottomPadding }]}
                showsVerticalScrollIndicator={false}
                scrollEnabled={false}
              >
                <DappListSkeleton rows={8} />
              </ScrollView>
            ) : (
              <TabContentFade key={`dapps:${dappCategory}`} style={styles.listWrapper}>
                <LegendList
                  key={`dapps-list:${dappCategory}`}
                  style={styles.list}
                  data={dapps}
                  renderItem={renderDappItem}
                  keyExtractor={dappKeyExtractor}
                  getFixedItemSize={() => 68}
                  estimatedItemSize={68}
                  recycleItems={true}
                  contentContainerStyle={[styles.listContent, { paddingBottom: bottomPadding }]}
                  showsVerticalScrollIndicator={false}
                  ListEmptyComponent={renderDappsEmpty}
                  refreshControl={
                    <RefreshControl
                      refreshing={isRefreshing}
                      onRefresh={() => {
                        void refresh();
                      }}
                      tintColor="#FFFFFF"
                    />
                  }
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                />
              </TabContentFade>
            )}
          </View>
        </>
      ) : (
        <>
          <PredictCategoryTabs
            activeCategory={predictCategory}
            onSelectCategory={handleSelectPredictCategory}
          />

          <View style={styles.listWrapper}>
            {isLoading ? (
              <ScrollView
                style={styles.list}
                contentContainerStyle={[styles.predictListContent, { paddingBottom: bottomPadding }]}
                showsVerticalScrollIndicator={false}
                scrollEnabled={false}
              >
                <PredictListSkeleton cards={3} />
              </ScrollView>
            ) : (
              <TabContentFade key={`predict:${predictCategory}`} style={styles.listWrapper}>
                <LegendList
                  key={`predict-list:${predictCategory}`}
                  style={styles.list}
                  data={displayedPredictMarkets}
                  renderItem={renderPredictItem}
                  keyExtractor={predictKeyExtractor}
                  estimatedItemSize={196}
                  recycleItems={true}
                  ListHeaderComponent={renderPredictHeader}
                  contentContainerStyle={[
                    styles.predictListContent,
                    { paddingBottom: bottomPadding },
                  ]}
                  showsVerticalScrollIndicator={false}
                  ListEmptyComponent={renderPredictEmpty}
                  refreshControl={
                    <RefreshControl
                      refreshing={isRefreshing}
                      onRefresh={() => {
                        void refresh();
                      }}
                      tintColor="#FFFFFF"
                    />
                  }
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                />
              </TabContentFade>
            )}
          </View>
        </>
      )}
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  searchSection: {
    marginTop: 8,
    marginBottom: 14,
  },
  tabsSection: {
    marginBottom: 14,
  },
  listWrapper: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
  },
  predictListContent: {
    paddingTop: 10,
  },
  predictHeaderContainer: {
    paddingTop: 2,
  },
  trendingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  trendingHeading: {
    fontFamily: Fonts.displayBold,
    fontSize: 19,
    lineHeight: 24,
    color: '#FFFFFF',
  },
  predictItemWrapper: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  emptyContainer: {
    paddingTop: 60,
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.45)',
    textAlign: 'center',
  },
});
