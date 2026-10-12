import { LegendList } from '@legendapp/list/react-native';
import { useRouter } from 'expo-router';
import { memo, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { DappFilterPills } from '../components/DappFilterPills';
import { DappListItem } from '../components/DappListItem';
import { DiscoverFilterTabs } from '../components/DiscoverFilterTabs';
import { DiscoverSearchBar } from '../components/DiscoverSearchBar';
import { DiscoverSectionTabs } from '../components/DiscoverSectionTabs';
import { DiscoverTokenListItem } from '../components/DiscoverTokenListItem';
import { PredictCategoryTabs } from '../components/PredictCategoryTabs';
import { PredictMarketCard } from '../components/PredictMarketCard';
import { discoverRepository } from '../data/discoverRepository';
import type { DappSite, DiscoverToken, PredictMarket } from '../domain/discoverTypes';
import { useDiscover } from '../hooks/useDiscover';

export const DiscoverScreen = memo(function DiscoverScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const {
    activeSection,
    setActiveSection,
    tokensTab,
    setTokensTab,
    searchQuery,
    setSearchQuery,
    clearSearch,
    dappCategory,
    setDappCategory,
    dappSort,
    setDappSort,
    predictCategory,
    setPredictCategory,
    tokens,
    dapps,
    predictMarkets,
  } = useDiscover();

  const handlePressToken = useCallback(
    (token: DiscoverToken) => {
      router.push({ pathname: '/token/[id]', params: { id: token.id } });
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

  const handlePressPredict = useCallback(
    (market: PredictMarket) => {
      router.push({ pathname: '/browser', params: { url: market.url } });
    },
    [router],
  );

  const handleToggleDappSort = useCallback(() => {
    setDappSort((prev) => (prev === 'rank' ? 'name' : 'rank'));
  }, [setDappSort]);

  const renderTokenItem = useCallback(
    ({ item }: { item: DiscoverToken }) => (
      <DiscoverTokenListItem token={item} onPress={handlePressToken} />
    ),
    [handlePressToken],
  );

  const renderDappItem = useCallback(
    ({ item }: { item: DappSite }) => (
      <DappListItem dapp={item} onPress={handlePressDapp} />
    ),
    [handlePressDapp],
  );

  const renderPredictItem = useCallback(
    ({ item }: { item: PredictMarket }) => (
      <PredictMarketCard market={item} onPress={handlePressPredict} />
    ),
    [handlePressPredict],
  );

  const tokenKeyExtractor = useCallback((item: DiscoverToken) => item.id, []);
  const dappKeyExtractor = useCallback((item: DappSite) => item.id, []);
  const predictKeyExtractor = useCallback((item: PredictMarket) => item.id, []);

  const renderEmpty = useCallback(() => {
    let emptyTitle = 'No tokens found';
    let emptySubtitle = 'No tokens available in this category.';

    if (activeSection === 'dapps') {
      emptyTitle = 'No dApps found';
      emptySubtitle = searchQuery
        ? `No dApps matching "${searchQuery}".`
        : 'No dApps available in this category.';
    } else if (activeSection === 'predict') {
      emptyTitle = 'No prediction markets found';
      emptySubtitle = searchQuery
        ? `No markets matching "${searchQuery}".`
        : 'No markets available in this category.';
    } else if (searchQuery) {
      emptySubtitle = `No results matching "${searchQuery}".`;
    }

    return (
      <View style={styles.emptyContainer}>
        <AppText style={styles.emptyTitle}>{emptyTitle}</AppText>
        <AppText style={styles.emptySubtitle}>{emptySubtitle}</AppText>
      </View>
    );
  }, [activeSection, searchQuery]);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 14 }]}>
      {/* Search Input Bar */}
      <View style={styles.searchSection}>
        <DiscoverSearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClear={clearSearch}
        />
      </View>

      {/* Top Section Segmented Tabs: Tokens | Predict | dApps */}
      <DiscoverSectionTabs
        activeSection={activeSection}
        onSelectSection={setActiveSection}
      />

      {/* Sub-Filters based on Active Section */}
      {activeSection === 'tokens' && (
        <View style={styles.subFilterSection}>
          <DiscoverFilterTabs
            activeTab={tokensTab}
            onSelectTab={setTokensTab}
          />
        </View>
      )}

      {activeSection === 'dapps' && (
        <DappFilterPills
          activeCategory={dappCategory}
          onSelectCategory={setDappCategory}
          activeSort={dappSort}
          onToggleSort={handleToggleDappSort}
        />
      )}

      {activeSection === 'predict' && (
        <PredictCategoryTabs
          activeCategory={predictCategory}
          onSelectCategory={setPredictCategory}
        />
      )}

      {/* 60fps Virtualized Content Lists */}
      <View style={styles.listWrapper}>
        {activeSection === 'tokens' && (
          <LegendList
            style={styles.list}
            data={tokens}
            renderItem={renderTokenItem}
            keyExtractor={tokenKeyExtractor}
            getFixedItemSize={() => 64}
            estimatedItemSize={64}
            recycleItems={true}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={renderEmpty}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          />
        )}

        {activeSection === 'dapps' && (
          <LegendList
            style={styles.list}
            data={dapps}
            renderItem={renderDappItem}
            keyExtractor={dappKeyExtractor}
            getFixedItemSize={() => 68}
            estimatedItemSize={68}
            recycleItems={true}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={renderEmpty}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          />
        )}

        {activeSection === 'predict' && (
          <LegendList
            style={styles.list}
            data={predictMarkets}
            renderItem={renderPredictItem}
            keyExtractor={predictKeyExtractor}
            estimatedItemSize={180}
            recycleItems={true}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={renderEmpty}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          />
        )}
      </View>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  searchSection: {
    marginBottom: 20,
  },
  subFilterSection: {
    marginBottom: 16,
  },
  listWrapper: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 25,
    paddingBottom: 110,
  },
  emptyContainer: {
    paddingTop: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    color: '#FFFFFF',
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.40)',
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});
