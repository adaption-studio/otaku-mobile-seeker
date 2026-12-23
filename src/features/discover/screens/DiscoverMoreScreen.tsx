import { Ionicons } from '@expo/vector-icons';
import { LegendList } from '@legendapp/list/react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { TabContentFade } from '@/design/components/TabContentFade';
import { TokenListSkeleton } from '@/design/components/TokenListSkeleton';
import { Fonts } from '@/design/foundations/fonts';
import { DappListItem } from '../components/DappListItem';
import { DappListSkeleton } from '../components/DappListSkeleton';
import { DiscoverTokenListItem } from '../components/DiscoverTokenListItem';
import { discoverRepository } from '../data/discoverRepository';
import type { DappSite, DiscoverTab, DiscoverToken } from '../domain/discoverTypes';

const CANCEL_ICON = require('@/assets/swap-send-screen/Cancel.svg');

function toDiscoverTab(value: string | undefined): DiscoverTab {
  if (value === 'top_gainers' || value === 'volume' || value === 'new') {
    return value;
  }

  return 'trending';
}

function matches(query: string, values: string[]): boolean {
  if (query.length === 0) {
    return true;
  }

  return values.some((value) => value.toLowerCase().includes(query));
}

export const DiscoverMoreScreen = memo(function DiscoverMoreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ kind?: string; tab?: string; title?: string }>();

  const kind = params.kind === 'dapps' ? 'dapps' : 'tokens';
  const tab = toDiscoverTab(params.tab);
  const title = params.title ?? (kind === 'dapps' ? 'Websites' : 'Tokens');

  const [tokens, setTokens] = useState<DiscoverToken[]>(
    () => (kind === 'tokens' ? (discoverRepository.getCachedDiscoverTokens(tab) ?? []) : []),
  );

  const [dapps, setDapps] = useState<DappSite[]>(
    () => (kind === 'dapps' ? (discoverRepository.getCachedExploreDapps('All') ?? []) : []),
  );

  const [isLoading, setIsLoading] = useState(() =>
    kind === 'dapps'
      ? discoverRepository.getCachedExploreDapps('All') === undefined
      : discoverRepository.getCachedDiscoverTokens(tab) === undefined,
  );

  const [query, setQuery] = useState('');

  const close = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/discover');
    }
  }, [router]);

  useEffect(() => {
    let isActive = true;

    const hasCached =
      kind === 'dapps'
        ? discoverRepository.getCachedExploreDapps('All') !== undefined
        : discoverRepository.getCachedDiscoverTokens(tab) !== undefined;

    if (!hasCached) {
      setIsLoading(true);
    }

    const done = () => {
      if (isActive) {
        setIsLoading(false);
      }
    };

    const fail = (cause: unknown) => {
      if (isActive) {
        console.warn('[DiscoverMore] Failed to load:', cause);
        setIsLoading(false);
      }
    };

    if (kind === 'dapps') {
      discoverRepository
        .fetchExploreDapps('All')
        .then((data) => {
          if (isActive) setDapps(data);
        })
        .catch(fail)
        .finally(done);
    } else {
      discoverRepository
        .fetchDiscoverTokens(tab)
        .then((data) => {
          if (isActive) setTokens(data);
        })
        .catch(fail)
        .finally(done);
    }

    return () => {
      isActive = false;
    };
  }, [kind, tab]);

  const q = query.trim().toLowerCase();

  const visibleTokens = useMemo(
    () => tokens.filter((token) => matches(q, [token.name, token.ticker])),
    [tokens, q]
  );

  const visibleDapps = useMemo(
    () => dapps.filter((dapp) => matches(q, [dapp.name, dapp.category])),
    [dapps, q]
  );

  const handlePressToken = useCallback(
    (token: DiscoverToken) => {
      router.push({ pathname: '/token/[id]', params: { id: token.id } });
    },
    [router]
  );

  const handlePressDapp = useCallback(
    (dapp: DappSite) => {
      void discoverRepository.recordDappVisit(dapp.id, dapp.url);
      router.push({ pathname: '/browser', params: { url: dapp.url } });
    },
    [router]
  );

  const renderTokenItem = useCallback(
    ({ item }: { item: DiscoverToken }) => (
      <DiscoverTokenListItem token={item} onPress={handlePressToken} />
    ),
    [handlePressToken]
  );

  const renderDappItem = useCallback(
    ({ item }: { item: DappSite }) => <DappListItem dapp={item} onPress={handlePressDapp} />,
    [handlePressDapp]
  );

  const tokenKeyExtractor = useCallback((item: DiscoverToken) => item.id, []);
  const dappKeyExtractor = useCallback((item: DappSite) => item.id, []);

  const data: (DiscoverToken | DappSite)[] = kind === 'dapps' ? visibleDapps : visibleTokens;
  const showEmpty = !isLoading && data.length === 0;

  const listHeader = (
    <View>
      <View style={styles.header}>
        <View style={styles.titlePill}>
          <AppText style={styles.titleText}>{title}</AppText>
        </View>

        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
        >
          <Image source={CANCEL_ICON} style={styles.closeIcon} contentFit="contain" />
        </Pressable>
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={`Search ${title.toLowerCase()}`}
            placeholderTextColor="rgba(255, 255, 255, 0.35)"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search" style={styles.clearButton}>
              <Ionicons name="close-circle" size={18} color="rgba(255, 255, 255, 0.45)" />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      {isLoading ? (
        <View style={styles.list}>
          {listHeader}
          <View style={styles.listContent}>
            {kind === 'dapps' ? <DappListSkeleton rows={8} /> : <TokenListSkeleton rows={10} />}
          </View>
        </View>
      ) : kind === 'dapps' ? (
        <TabContentFade key="more:dapps" style={styles.list}>
          <LegendList
            style={styles.list}
            data={visibleDapps}
            renderItem={renderDappItem}
            keyExtractor={dappKeyExtractor}
            getFixedItemSize={() => 68}
            estimatedItemSize={68}
            recycleItems={true}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={listHeader}
            contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
            ListEmptyComponent={showEmpty ? <EmptyState /> : null}
          />
        </TabContentFade>
      ) : (
        <TabContentFade key={`more:tokens:${tab}`} style={styles.list}>
          <LegendList
            style={styles.list}
            data={visibleTokens}
            renderItem={renderTokenItem}
            keyExtractor={tokenKeyExtractor}
            getFixedItemSize={() => 64}
            estimatedItemSize={64}
            recycleItems={true}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={listHeader}
            contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
            ListEmptyComponent={showEmpty ? <EmptyState /> : null}
          />
        </TabContentFade>
      )}
    </AppScreen>
  );
});

function EmptyState() {
  return (
    <View style={styles.empty}>
      <AppText style={styles.emptyText}>Nothing here yet</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  titlePill: {
    height: 45,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    lineHeight: 21,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    width: 18,
    height: 18,
  },
  searchContainer: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  searchInputContainer: {
    height: 47,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    color: '#FFFFFF',
  },
  clearButton: {
    paddingLeft: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  empty: {
    paddingTop: 48,
    alignItems: 'center',
  },
  emptyText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontFamily: Fonts.regular,
    fontSize: 14,
  },
  pressed: {
    opacity: 0.7,
  },
});
