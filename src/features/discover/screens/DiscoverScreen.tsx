import { Ionicons } from '@expo/vector-icons';
import { LegendList } from '@legendapp/list/react-native';
import { useRouter } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { TokenListSkeleton } from '@/design/components/TokenListSkeleton';
import { Fonts } from '@/design/foundations/fonts';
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
      router.push({
        pathname: '/browser',
        params: { url: `https://bulk.trade/trade/${encodeURIComponent(perp.id)}` },
      });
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
    if (isLoading && livePredictMarkets.length === 0 && predictMarkets.length === 0) {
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
            <AppText style={styles.trendingHeading}>Trending</AppText>
            <Ionicons name="chevron-forward" size={18} color="rgba(255, 255, 255, 0.52)" />
          </View>
        ) : null}
      </View>
    );
  }, [
    isLoading,
    livePredictMarkets,
    predictMarkets.length,
    showingAllLive,
    navigateToPredictMarket,
    toggleShowingAllLive,
  ]);

  const tokenKeyExtractor = useCallback((item: DiscoverToken) => item.id, []);
  const perpKeyExtractor = useCallback((item: DiscoverPerpMarket) => item.id, []);
  const dappKeyExtractor = useCallback((item: DappSite) => item.id, []);
  const predictKeyExtractor = useCallback((item: PredictMarket) => item.id, []);

  const renderRankedEmpty = useCallback(
    (emptyLabel: string) => {
      if (isLoading) {
        return <TokenListSkeleton rows={10} showRank />;
      }

      return (
        <View style={styles.emptyContainer}>
          <AppText style={styles.emptyTitle}>{emptyLabel}</AppText>
          <AppText style={styles.emptySubtitle}>
            {searchQuery ? `No results matching "${searchQuery}".` : 'Nothing to show right now.'}
          </AppText>
        </View>
      );
    },
    [isLoading, searchQuery],
  );

  const renderTokensEmpty = useCallback(
    () => renderRankedEmpty('No tokens found'),
    [renderRankedEmpty],
  );

  const renderPerpsEmpty = useCallback(
    () => renderRankedEmpty('No perp markets found'),
    [renderRankedEmpty],
  );

  const renderEmpty = useCallback(() => {
    if (isLoading) {
      return activeSection === 'predict' ? (
        <PredictListSkeleton cards={3} />
      ) : (
        <DappListSkeleton rows={8} />
      );
    }

    return (
      <View style={styles.emptyContainer}>
        <AppText style={styles.emptyTitle}>
          {activeSection === 'predict' ? 'No prediction markets found' : 'No dApps found'}
        </AppText>
        <AppText style={styles.emptySubtitle}>
          {searchQuery ? `No results matching "${searchQuery}".` : 'Nothing to show right now.'}
        </AppText>
      </View>
    );
  }, [activeSection, searchQuery, isLoading]);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 12 }]}>
      <View style={styles.searchSection}>
        <DiscoverSearchBar value={searchQuery} onChangeText={setSearchQuery} onClear={clearSearch} />
      </View>

      <View style={styles.tabsSection}>
        <DiscoverSectionTabs activeSection={activeSection} onSelectSection={setActiveSection} />
      </View>

      {activeSection === 'tokens' || activeSection === 'perps' ? (
        <View style={styles.listWrapper}>
          {activeSection === 'tokens' ? (
            <>
              <TokenCategoryTabs activeTab={tokenTab} onSelectTab={setTokenTab} />
              <LegendList
                style={styles.list}
                data={tokens}
                renderItem={renderTokenItem}
                keyExtractor={tokenKeyExtractor}
                getFixedItemSize={() => 66}
                estimatedItemSize={66}
                recycleItems={true}
                contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 110 }]}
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
            </>
          ) : (
            <LegendList
              style={styles.list}
              data={perpMarkets}
              renderItem={renderPerpItem}
              keyExtractor={perpKeyExtractor}
              getFixedItemSize={() => 66}
              estimatedItemSize={66}
              recycleItems={true}
              contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 110 }]}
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
          )}
        </View>
      ) : (
        <>
          {activeSection === 'dapps' ? (
            <DappCategoryTabs activeCategory={dappCategory} onSelectCategory={setDappCategory} />
          ) : (
            <PredictCategoryTabs
              activeCategory={predictCategory}
              onSelectCategory={handleSelectPredictCategory}
            />
          )}

          <View style={styles.listWrapper}>
            {activeSection === 'dapps' ? (
              <LegendList
                style={styles.list}
                data={dapps}
                renderItem={renderDappItem}
                keyExtractor={dappKeyExtractor}
                getFixedItemSize={() => 68}
                estimatedItemSize={68}
                recycleItems={true}
                contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 110 }]}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={renderEmpty}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
              />
            ) : (
              <LegendList
                style={styles.list}
                data={displayedPredictMarkets}
                renderItem={renderPredictItem}
                keyExtractor={predictKeyExtractor}
                estimatedItemSize={196}
                recycleItems={true}
                ListHeaderComponent={renderPredictHeader}
                contentContainerStyle={[
                  styles.predictListContent,
                  { paddingBottom: insets.bottom + 110 },
                ]}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={renderEmpty}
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
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 16,
  },
  emptySubtitle: {
    color: 'rgba(255, 255, 255, 0.40)',
    fontFamily: Fonts.regular,
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});
