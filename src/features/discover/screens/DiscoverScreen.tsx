import { LegendList } from '@legendapp/list/react-native';
import { useRouter } from 'expo-router';
import { memo, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { DiscoverFilterTabs } from '../components/DiscoverFilterTabs';
import { DiscoverSearchBar } from '../components/DiscoverSearchBar';
import { DiscoverTokenListItem } from '../components/DiscoverTokenListItem';
import type { DiscoverToken } from '../domain/discoverTypes';
import { useDiscoverTokens } from '../hooks/useDiscoverTokens';

export const DiscoverScreen = memo(function DiscoverScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    tokens,
    clearSearch,
  } = useDiscoverTokens();

  const handlePressToken = useCallback(
    (token: DiscoverToken) => {
      router.push({ pathname: '/token/[id]', params: { id: token.id } });
    },
    [router],
  );

  const renderTokenItem = useCallback(
    ({ item }: { item: DiscoverToken }) => (
      <DiscoverTokenListItem token={item} onPress={handlePressToken} />
    ),
    [handlePressToken],
  );

  const keyExtractor = useCallback((item: DiscoverToken) => item.id, []);

  const renderEmpty = useCallback(() => (
    <View style={styles.emptyContainer}>
      <AppText style={styles.emptyTitle}>No tokens found</AppText>
      <AppText style={styles.emptySubtitle}>
        {searchQuery
          ? `No results matching "${searchQuery}".`
          : 'No tokens available in this category.'}
      </AppText>
    </View>
  ), [searchQuery]);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 14 }]}>
      {/* Header Search Bar (Figma nodes 442:1797 & 442:1804) */}
      <View style={styles.searchSection}>
        <DiscoverSearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClear={clearSearch}
        />
      </View>

      {/* Category Tabs (Figma nodes 440:927, 440:929, 440:928) */}
      <View style={styles.tabsSection}>
        <DiscoverFilterTabs
          activeTab={activeTab}
          onSelectTab={setActiveTab}
        />
      </View>

      {/* 60fps Virtualized Token List (Figma node 442:1715) */}
      <View style={styles.listWrapper}>
        <LegendList
          style={styles.list}
          data={tokens}
          renderItem={renderTokenItem}
          keyExtractor={keyExtractor}
          getFixedItemSize={() => 64}
          estimatedItemSize={64}
          recycleItems={true}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={renderEmpty}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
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
    marginBottom: 24,
  },
  tabsSection: {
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
