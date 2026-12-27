import { Ionicons } from '@expo/vector-icons';
import { LegendList } from '@legendapp/list/react-native';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppListSkeleton } from '@/design/components/AppListSkeleton';
import { AppScreen } from '@/design/components/AppScreen';
import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { TabContentFade } from '@/design/components/TabContentFade';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { GENERIC_TOKEN_ICON, metadataByMint } from '@/shared/tokens/tokenMetadata';
import type { Transaction } from '../domain/historyTypes';
import {
  type HistoryFilterTab,
  type ResolvedTransactionRow,
  resolveTransactionDisplay,
} from '../domain/resolveTransactionDisplay';
import { useTransactionHistory } from '../hooks/useTransactionHistory';

const SURFACE_COLOR = 'rgba(255, 250, 242, 0.03)';

const ROW_SURFACE_COLOR = 'rgba(255, 250, 242, 0.05)';

interface MappedHistoryRow {
  readonly transaction: Transaction;
  readonly resolved: ResolvedTransactionRow;
  readonly relativeTime: string;
}

function formatRelativeTime(timestampSeconds: number, justNowLabel: string): string {
  const deltaSeconds = Math.max(0, Math.floor(Date.now() / 1000) - timestampSeconds);

  if (deltaSeconds < 60) {
    return justNowLabel;
  }

  if (deltaSeconds < 3_600) {
    return `${Math.floor(deltaSeconds / 60)}m ago`;
  }

  if (deltaSeconds < 86_400) {
    return `${Math.floor(deltaSeconds / 3_600)}h ago`;
  }

  if (deltaSeconds < 604_800) {
    return `${Math.floor(deltaSeconds / 86_400)}d ago`;
  }

  return new Date(timestampSeconds * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatFullTimestamp(timestampSeconds: number): string {
  return new Date(timestampSeconds * 1000).toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function shortenAddress(value: string): string {
  if (value.length <= 14) {
    return value;
  }

  return `${value.slice(0, 6)}…${value.slice(-6)}`;
}

function resolveRowIconSource(resolved: ResolvedTransactionRow) {
  if (resolved.iconUrl !== undefined && resolved.iconUrl.startsWith('https://')) {
    return { uri: resolved.iconUrl };
  }

  if (resolved.primaryMint !== undefined) {
    const known = metadataByMint(resolved.primaryMint);

    if (known !== null) {
      return known.icon;
    }
  }

  return GENERIC_TOKEN_ICON;
}

const TabPill = memo(function TabPill({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tabButton,
        active && styles.activeTab,
        pressed && styles.pressedScale,
      ]}
    >
      <AppText style={[styles.tabText, active && styles.activeTabText]}>{label}</AppText>
    </Pressable>
  );
});

const TransactionCard = memo(function TransactionCard({
  item,
  onPress,
}: {
  item: MappedHistoryRow;
  onPress: (item: MappedHistoryRow) => void;
}) {
  const { resolved, relativeTime } = item;
  const iconSource = resolveRowIconSource(resolved);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${resolved.tokenName} ${resolved.amount} ${resolved.statusLabel}`}
      onPress={() => onPress(item)}
      style={({ pressed }) => [styles.itemPressable, pressed && styles.pressedScale]}
    >
      <AppSquircle
        borderRadius={22}
        borderSmoothing={1}
        backgroundColor={ROW_SURFACE_COLOR}
        borderWidth={1}
        borderColor="rgba(255, 255, 255, 0.05)"
        style={styles.itemContainer}
      >
        <View style={styles.itemImageWrap}>
          <Image source={iconSource} style={styles.itemImage} contentFit="cover" />
        </View>

        <View style={styles.itemContent}>
          <View style={styles.topRow}>
            <AppText style={styles.tokenName} numberOfLines={1}>
              {resolved.tokenName}
            </AppText>
            {resolved.amount.length > 0 ? (
              <AppText style={styles.amount} numberOfLines={1}>
                {resolved.amount}
              </AppText>
            ) : null}
          </View>

          <View style={styles.bottomRow}>
            <AppText style={styles.timeText} numberOfLines={1}>
              {relativeTime}
            </AppText>
            <View
              style={[
                styles.statusBadge,
                resolved.isIncoming && styles.statusBadgeIncoming,
              ]}
            >
              <AppText
                style={[
                  styles.statusText,
                  resolved.isIncoming && styles.statusTextIncoming,
                ]}
              >
                {resolved.statusLabel}
              </AppText>
            </View>
          </View>
        </View>
      </AppSquircle>
    </Pressable>
  );
});

const TransactionDetailModal = memo(function TransactionDetailModal({
  selected,
  onClose,
  onViewToken,
  onOpenSolscan,
}: {
  selected: MappedHistoryRow | null;
  onClose: () => void;
  onViewToken: (mint: string) => void;
  onOpenSolscan: (signature: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [copiedField, setCopiedField] = useState<'sig' | 'addr' | null>(null);

  const handleCopy = useCallback(async (value: string, field: 'sig' | 'addr') => {
    try {
      await Clipboard.setStringAsync(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1_500);
    } catch {
      // Ignore clipboard permission failures gracefully
    }
  }, []);

  const handleShare = useCallback(async () => {
    if (selected === null) {
      return;
    }

    const solscanUrl = `https://solscan.io/tx/${encodeURIComponent(selected.transaction.signature)}`;
    const summary = `${selected.resolved.statusLabel} ${selected.resolved.amount || selected.resolved.tokenName}\n${solscanUrl}`;

    try {
      await Share.share({
        message: summary,
        url: solscanUrl,
        title: 'Transaction Details',
      });
    } catch {
      // User dismissed share sheet
    }
  }, [selected]);

  if (selected === null) {
    return null;
  }

  const { transaction, resolved } = selected;
  const iconSource = resolveRowIconSource(resolved);
  const feeSol = `${(transaction.fee / 1e9).toFixed(5)} SOL`;
  const addressLabel = resolved.isIncoming ? 'Received from' : 'Sent to';

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close transaction details"
          style={styles.modalDismissLayer}
          onPress={onClose}
        />

        <View
          style={[
            styles.modalSheet,
            { paddingBottom: Math.max(insets.bottom, 20) + 8 },
          ]}
        >
          <View style={styles.sheetHandle} />

          {/* Header Pill + Close */}
          <View style={styles.sheetHeaderRow}>
            <View style={styles.sheetTokenPill}>
              <View style={styles.sheetIconWrap}>
                <Image source={iconSource} style={styles.sheetIcon} contentFit="cover" />
              </View>
              <AppText style={styles.sheetTokenTitle} numberOfLines={1}>
                {resolved.tokenName}
              </AppText>
              <View
                style={[
                  styles.statusBadge,
                  resolved.isIncoming && styles.statusBadgeIncoming,
                ]}
              >
                <AppText
                  style={[
                    styles.statusText,
                    resolved.isIncoming && styles.statusTextIncoming,
                  ]}
                >
                  {resolved.statusLabel}
                </AppText>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={({ pressed }) => [styles.sheetCloseBtn, pressed && styles.pressedScale]}
            >
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </Pressable>
          </View>

          {resolved.amount.length > 0 ? (
            <AppText style={styles.sheetAmount}>{resolved.amount}</AppText>
          ) : null}

          {/* Quick Actions */}
          <View style={styles.sheetActionRow}>
            {resolved.primaryMint !== undefined && resolved.primaryMint.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  onViewToken(resolved.primaryMint ?? '');
                }}
                style={({ pressed }) => [styles.sheetActionBtn, pressed && styles.pressedScale]}
              >
                <Ionicons name="stats-chart-outline" size={17} color="#FFFFFF" />
                <AppText style={styles.sheetActionText}>View Token</AppText>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void handleShare();
              }}
              style={({ pressed }) => [styles.sheetActionBtn, pressed && styles.pressedScale]}
            >
              <Ionicons name="share-outline" size={17} color="#FFFFFF" />
              <AppText style={styles.sheetActionText}>Share</AppText>
            </Pressable>
          </View>

          {/* Details Card */}
          <AppSquircle
            borderRadius={20}
            borderSmoothing={1}
            backgroundColor="#171717"
            borderWidth={1}
            borderColor="rgba(255, 255, 255, 0.06)"
            style={styles.sheetDetailsCard}
          >
            {resolved.counterparty !== undefined && resolved.counterparty.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy address"
                onPress={() => {
                  void handleCopy(resolved.counterparty ?? '', 'addr');
                }}
                style={styles.detailRow}
              >
                <AppText style={styles.detailLabel}>{addressLabel}</AppText>
                <View style={styles.detailValueCopy}>
                  <AppText style={styles.detailValue} numberOfLines={1}>
                    {copiedField === 'addr'
                      ? 'Copied'
                      : shortenAddress(resolved.counterparty)}
                  </AppText>
                  <Ionicons
                    name={copiedField === 'addr' ? 'checkmark' : 'copy-outline'}
                    size={13}
                    color={copiedField === 'addr' ? '#4ADE80' : '#888888'}
                  />
                </View>
              </Pressable>
            ) : null}

            <View style={styles.detailRow}>
              <AppText style={styles.detailLabel}>Time</AppText>
              <AppText style={styles.detailValue} numberOfLines={1}>
                {formatFullTimestamp(transaction.timestamp)}
              </AppText>
            </View>

            <View style={styles.detailRow}>
              <AppText style={styles.detailLabel}>Network fee</AppText>
              <AppText style={styles.detailValue}>{feeSol}</AppText>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy transaction signature"
              onPress={() => {
                void handleCopy(transaction.signature, 'sig');
              }}
              style={[styles.detailRow, styles.detailRowLast]}
            >
              <AppText style={styles.detailLabel}>Signature</AppText>
              <View style={styles.detailValueCopy}>
                <AppText style={styles.detailValue} numberOfLines={1}>
                  {copiedField === 'sig'
                    ? 'Copied'
                    : shortenAddress(transaction.signature)}
                </AppText>
                <Ionicons
                  name={copiedField === 'sig' ? 'checkmark' : 'copy-outline'}
                  size={13}
                  color={copiedField === 'sig' ? '#4ADE80' : '#888888'}
                />
              </View>
            </Pressable>
          </AppSquircle>

          {/* Solscan CTA */}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onClose();
              onOpenSolscan(transaction.signature);
            }}
            style={({ pressed }) => [styles.solscanBtn, pressed && styles.pressedScale]}
          >
            <AppText style={styles.solscanBtnText}>View on Solscan</AppText>
            <Ionicons name="open-outline" size={16} color="rgba(255, 255, 255, 0.72)" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
});

export const HistoryScreen = memo(function HistoryScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const {
    transactions,
    isLoading,
    isLoadingMore,
    error,
    hasMore,
    refresh,
    loadMore,
  } = useTransactionHistory();

  const [activeTab, setActiveTab] = useState<HistoryFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedRow, setSelectedRow] = useState<MappedHistoryRow | null>(null);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/portfolio');
    }
  }, [router]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);

    try {
      await refresh();
    } finally {
      setIsRefreshing(false);
    }
  }, [refresh]);

  const handleEndReached = useCallback(() => {
    if (hasMore) {
      void loadMore();
    }
  }, [hasMore, loadMore]);

  const handleViewToken = useCallback(
    (mint: string) => {
      if (mint.length === 0) {
        return;
      }

      router.push({ pathname: '/token/[id]', params: { id: mint } });
    },
    [router],
  );

  const handleOpenSolscan = useCallback(
    (signature: string) => {
      if (signature.length === 0) {
        return;
      }

      // SAFETY: Expo Router typegen will register the browser route params
      router.push({
        pathname: '/(app)/browser',
        params: { url: `https://solscan.io/tx/${encodeURIComponent(signature)}` },
      } as never);
    },
    [router],
  );

  const justNowLabel = t('historyUi.justNow');
  const swapLabel = t('historyUi.swap');
  const transferLabel = t('historyUi.transfer');

  const mappedRows = useMemo<MappedHistoryRow[]>(() => {
    const labels = {
      swap: swapLabel,
      received: 'Received',
      sent: 'Sent',
      transfer: transferLabel,
    };

    const rows: MappedHistoryRow[] = [];

    for (const tx of transactions) {
      rows.push({
        transaction: tx,
        resolved: resolveTransactionDisplay(tx, labels),
        relativeTime: formatRelativeTime(tx.timestamp, justNowLabel),
      });
    }

    return rows;
  }, [transactions, justNowLabel, swapLabel, transferLabel]);

  const filteredRows = useMemo<MappedHistoryRow[]>(() => {
    const query = searchQuery.trim().toLowerCase();
    const out: MappedHistoryRow[] = [];

    for (const row of mappedRows) {
      if (activeTab === 'transfers' && row.resolved.filterCategory !== 'transfer') {
        continue;
      }

      if (activeTab === 'trades' && row.resolved.filterCategory !== 'trade') {
        continue;
      }

      if (query.length > 0) {
        const haystack =
          `${row.resolved.tokenName} ${row.resolved.amount} ${row.resolved.statusLabel} ${row.transaction.signature}`.toLowerCase();

        if (!haystack.includes(query)) {
          continue;
        }
      }

      out.push(row);
    }

    return out;
  }, [mappedRows, activeTab, searchQuery]);

  const renderItem = useCallback(
    ({ item }: { item: MappedHistoryRow }) => (
      <TransactionCard item={item} onPress={setSelectedRow} />
    ),
    [],
  );

  const keyExtractor = useCallback((item: MappedHistoryRow) => item.transaction.signature, []);

  return (
    <AppScreen
      edges={[]}
      style={[
        styles.screen,
        {
          paddingTop: insets.top + 8,
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      {/* Top Header: Back Squircle + Search Bar */}
      <View style={styles.headerContainer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={handleBack}
          style={({ pressed }) => [styles.backPressable, pressed && styles.pressedScale]}
        >
          <AppSquircle
            borderRadius={16}
            borderSmoothing={1}
            backgroundColor="#222222"
            borderWidth={1}
            borderColor="rgba(255, 255, 255, 0.06)"
            style={styles.backButtonSquircle}
          >
            <Ionicons name="chevron-back" size={22} color={palette.white} />
          </AppSquircle>
        </Pressable>

        <AppSquircle
          borderRadius={16}
          borderSmoothing={1}
          backgroundColor="#222222"
          borderWidth={1}
          borderColor="rgba(255, 255, 255, 0.08)"
          style={styles.searchBar}
        >
          <Ionicons name="search" size={18} color="rgba(255, 255, 255, 0.45)" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search transactions"
            placeholderTextColor="#666666"
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={8}
              onPress={() => setSearchQuery('')}
              style={({ pressed }) => [styles.clearBtn, pressed && styles.pressedScale]}
            >
              <Ionicons name="close-circle" size={18} color="rgba(255, 255, 255, 0.45)" />
            </Pressable>
          ) : null}
        </AppSquircle>
      </View>

      {/* Main Outer Squircle Surface */}
      <AppSquircle
        borderRadius={34}
        borderSmoothing={1}
        backgroundColor={SURFACE_COLOR}
        borderWidth={1}
        borderColor="rgba(255, 255, 255, 0.06)"
        style={styles.mainContainer}
      >
        {/* Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContent}
          style={styles.tabsScroll}
        >
          <TabPill label="All" active={activeTab === 'all'} onPress={() => setActiveTab('all')} />
          <TabPill
            label="Transfers"
            active={activeTab === 'transfers'}
            onPress={() => setActiveTab('transfers')}
          />
          <TabPill
            label="Trades"
            active={activeTab === 'trades'}
            onPress={() => setActiveTab('trades')}
          />
        </ScrollView>

        {/* List Body */}
        <View style={styles.listContainer}>
          {isLoading && transactions.length === 0 ? (
            <View style={styles.skeletonWrap}>
              <AppListSkeleton rows={6} rowHeight={72} borderRadius={22} />
            </View>
          ) : error !== null && transactions.length === 0 ? (
            <View style={styles.center}>
              <AppText style={styles.emptyText}>{error}</AppText>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  void refresh();
                }}
                style={({ pressed }) => [styles.retryBtn, pressed && styles.pressedScale]}
              >
                <AppText style={styles.retryText}>{t('networkActions.retry')}</AppText>
              </Pressable>
            </View>
          ) : filteredRows.length === 0 ? (
            <View style={styles.center}>
              <AppText style={styles.emptyText}>
                {searchQuery.trim().length > 0
                  ? 'No matching transactions'
                  : t('historyUi.empty')}
              </AppText>
            </View>
          ) : (
            <TabContentFade key={`history:${activeTab}`} style={styles.list}>
              <LegendList
                style={styles.list}
                data={filteredRows}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                estimatedItemSize={82}
                recycleItems
                onEndReached={handleEndReached}
                refreshControl={
                  <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={() => {
                      void handleRefresh();
                    }}
                    tintColor="#FFFFFF"
                  />
                }
                ListFooterComponent={
                  isLoadingMore ? (
                    <View style={styles.footer}>
                      <ActivityIndicator color={palette.sand} />
                    </View>
                  ) : null
                }
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              />
            </TabContentFade>
          )}
        </View>
      </AppSquircle>

      <TransactionDetailModal
        selected={selectedRow}
        onClose={() => setSelectedRow(null)}
        onViewToken={handleViewToken}
        onOpenSolscan={handleOpenSolscan}
      />
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 18,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18,
    marginTop: 6,
  },
  backPressable: {
    width: 48,
    height: 48,
  },
  backButtonSquircle: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
  },
  searchBar: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    color: palette.white,
    fontFamily: Fonts.regular,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  clearBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainContainer: {
    flex: 1,
    borderRadius: 34,
    padding: 16,
    paddingTop: 14,
  },
  tabsScroll: {
    marginBottom: 14,
    flexGrow: 0,
  },
  tabsContent: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 16,
  },
  tabButton: {
    minHeight: 38,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    minWidth: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTab: {
    backgroundColor: '#333333',
  },
  tabText: {
    color: '#888888',
    fontSize: 13.5,
    fontFamily: Fonts.medium,
  },
  activeTabText: {
    color: palette.white,
  },
  listContainer: {
    flex: 1,
    width: '100%',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 12,
  },
  skeletonWrap: {
    flex: 1,
    paddingTop: 4,
  },
  itemPressable: {
    marginBottom: 10,
  },
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 14,
    minHeight: 72,
  },
  itemImageWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: 'hidden',
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  itemImage: {
    width: '100%',
    height: '100%',
  },
  itemContent: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 6,
    minWidth: 0,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  tokenName: {
    color: palette.white,
    fontSize: 15.5,
    fontFamily: Fonts.displayMedium,
    flexShrink: 1,
  },
  amount: {
    color: palette.white,
    fontSize: 15,
    fontFamily: Fonts.displayMedium,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  timeText: {
    color: '#828282',
    fontSize: 12,
    fontFamily: Fonts.regular,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#2A2A2A',
  },
  statusBadgeIncoming: {
    backgroundColor: 'rgba(74, 222, 128, 0.12)',
  },
  statusText: {
    color: '#A1A1AA',
    fontSize: 11,
    fontFamily: Fonts.medium,
  },
  statusTextIncoming: {
    color: '#4ADE80',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 20,
  },
  emptyText: {
    color: '#828282',
    fontFamily: Fonts.regular,
    fontSize: 14,
    textAlign: 'center',
  },
  retryBtn: {
    minHeight: 44,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 100,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  footer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  pressedScale: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  // Detail Bottom Sheet
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  modalDismissLayer: {
    flex: 1,
  },
  modalSheet: {
    backgroundColor: '#202020',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.20)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 18,
  },
  sheetTokenPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#2A2A2A',
    borderRadius: 16,
    padding: 10,
    minWidth: 0,
  },
  sheetIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  sheetIcon: {
    width: '100%',
    height: '100%',
  },
  sheetTokenTitle: {
    flex: 1,
    color: palette.white,
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
  },
  sheetCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetAmount: {
    color: palette.white,
    fontFamily: Fonts.displayBold,
    fontSize: 32,
    lineHeight: 38,
    fontVariant: ['tabular-nums'],
    marginBottom: 18,
  },
  sheetActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  sheetActionBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: '#2B2B2B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sheetActionText: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  sheetDetailsCard: {
    borderRadius: 20,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.07)',
    gap: 12,
  },
  detailRowLast: {
    borderBottomWidth: 0,
  },
  detailLabel: {
    color: '#888888',
    fontFamily: Fonts.regular,
    fontSize: 13.5,
  },
  detailValue: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    flexShrink: 1,
    textAlign: 'right',
  },
  detailValueCopy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  solscanBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#2A2A2A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  solscanBtnText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
});
