import { LegendList } from '@legendapp/list/react-native';
import { useRouter } from 'expo-router';
import { memo, useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppListSkeleton } from '@/design/components/AppListSkeleton';
import { AppText } from '@/design/components/AppText';
import { TokenListSkeleton } from '@/design/components/TokenListSkeleton';
import { Fonts } from '@/design/foundations/fonts';
import { DappCategoryTabs } from '../components/DappCategoryTabs';
import { DappListItem } from '../components/DappListItem';
import { DiscoverSearchBar } from '../components/DiscoverSearchBar';
import { DiscoverSectionCard } from '../components/DiscoverSectionCard';
import { DiscoverSectionTabs } from '../components/DiscoverSectionTabs';
import { DiscoverTokenListItem } from '../components/DiscoverTokenListItem';
import { PredictCategoryTabs } from '../components/PredictCategoryTabs';
import { PredictMarketCard } from '../components/PredictMarketCard';
import { discoverRepository } from '../data/discoverRepository';
import type { DappSite, DiscoverTab, DiscoverToken, PredictMarket } from '../domain/discoverTypes';
import { useDiscover } from '../hooks/useDiscover';

export const DiscoverScreen = memo(function DiscoverScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const {
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    clearSearch,
    dappCategory,
    setDappCategory,
    predictCategory,
    setPredictCategory,
    trendingTokens,
    gainerTokens,
    volumeTokens,
    newTokens,
    sites,
    dapps,
    predictMarkets,
    isLoading,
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
      // SAFETY: Expo Router typegen will register the predict route
      router.push({ pathname: '/predict/[id]', params: { id: market.id } } as never);
    },
    [router],
  );

  const openMoreTokens = useCallback(
    (tab: DiscoverTab, title: string) => {
      // SAFETY: Expo Router typegen will register the discover-more route
      router.push({ pathname: '/discover-more', params: { kind: 'tokens', tab, title } } as never);
    },
    [router],
  );

  const openMoreSites = useCallback(() => {
    // SAFETY: Expo Router typegen will register the discover-more route
    router.push({ pathname: '/discover-more', params: { kind: 'dapps', title: 'Trending Sites' } } as never);
  }, [router]);

  const renderDappItem = useCallback(
    ({ item }: { item: DappSite }) => <DappListItem dapp={item} onPress={handlePressDapp} />,
    [handlePressDapp],
  );

  const renderPredictItem = useCallback(
    ({ item }: { item: PredictMarket }) => (
      <PredictMarketCard market={item} onPress={handlePressPredict} />
    ),
    [handlePressPredict],
  );

  const dappKeyExtractor = useCallback((item: DappSite) => item.id, []);
  const predictKeyExtractor = useCallback((item: PredictMarket) => item.id, []);

  const renderEmpty = useCallback(() => {
    if (isLoading) {
      return <AppListSkeleton rows={6} rowHeight={activeSection === 'predict' ? 150 : 64} />;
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

  const hasTokensHome =
    trendingTokens.length > 0 ||
    gainerTokens.length > 0 ||
    volumeTokens.length > 0 ||
    newTokens.length > 0 ||
    sites.length > 0;

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 14 }]}>
      <View style={styles.searchSection}>
        <DiscoverSearchBar value={searchQuery} onChangeText={setSearchQuery} onClear={clearSearch} />
      </View>

      <View style={styles.tabsSection}>
        <DiscoverSectionTabs activeSection={activeSection} onSelectSection={setActiveSection} />
      </View>

      {activeSection === 'tokens' ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.sectionsContent, { paddingBottom: insets.bottom + 110 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {isLoading && !hasTokensHome ? <TokenListSkeleton rows={6} /> : null}

          {!isLoading && !hasTokensHome ? (
            <View style={styles.emptyContainer}>
              <AppText style={styles.emptyTitle}>No tokens found</AppText>
              <AppText style={styles.emptySubtitle}>
                {searchQuery ? `No results matching "${searchQuery}".` : 'Nothing to show right now.'}
              </AppText>
            </View>
          ) : null}

          {hasTokensHome ? (
            <>
              {trendingTokens.length > 0 ? (
                <DiscoverSectionCard
                  title="Trending Tokens"
                  onPressMore={() => openMoreTokens('trending', 'Trending Tokens')}
                >
                  {trendingTokens.slice(0, 5).map((token) => (
                    <DiscoverTokenListItem key={token.id} token={token} onPress={handlePressToken} />
                  ))}
                </DiscoverSectionCard>
              ) : null}

              {gainerTokens.length > 0 ? (
                <DiscoverSectionCard
                  title="Top Gainers"
                  onPressMore={() => openMoreTokens('top_gainers', 'Top Gainers')}
                >
                  {gainerTokens.slice(0, 5).map((token) => (
                    <DiscoverTokenListItem key={token.id} token={token} onPress={handlePressToken} />
                  ))}
                </DiscoverSectionCard>
              ) : null}

              {volumeTokens.length > 0 ? (
                <DiscoverSectionCard
                  title="Top Volume"
                  onPressMore={() => openMoreTokens('volume', 'Top Volume')}
                >
                  {volumeTokens.slice(0, 5).map((token) => (
                    <DiscoverTokenListItem key={token.id} token={token} onPress={handlePressToken} />
                  ))}
                </DiscoverSectionCard>
              ) : null}

              {newTokens.length > 0 ? (
                <DiscoverSectionCard
                  title="New Tokens"
                  onPressMore={() => openMoreTokens('new', 'New Tokens')}
                >
                  {newTokens.slice(0, 5).map((token) => (
                    <DiscoverTokenListItem key={token.id} token={token} onPress={handlePressToken} />
                  ))}
                </DiscoverSectionCard>
              ) : null}

              {sites.length > 0 ? (
                <DiscoverSectionCard title="Trending Sites" onPressMore={openMoreSites}>
                  {sites.slice(0, 5).map((dapp) => (
                    <DappListItem key={dapp.id} dapp={dapp} onPress={handlePressDapp} />
                  ))}
                </DiscoverSectionCard>
              ) : null}
            </>
          ) : null}
        </ScrollView>
      ) : (
        <>
          {activeSection === 'dapps' ? (
            <DappCategoryTabs activeCategory={dappCategory} onSelectCategory={setDappCategory} />
          ) : (
            <PredictCategoryTabs activeCategory={predictCategory} onSelectCategory={setPredictCategory} />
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
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={renderEmpty}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
              />
            ) : (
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
    marginTop: 16,
    marginBottom: 16,
  },
  tabsSection: {
    marginBottom: 20,
  },
  scroll: {
    flex: 1,
  },
  sectionsContent: {
    paddingHorizontal: 25,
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
