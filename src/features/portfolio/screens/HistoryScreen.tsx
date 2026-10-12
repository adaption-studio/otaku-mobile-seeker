import { LegendList } from '@legendapp/list/react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { memo, useCallback } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { TokenTransfer, Transaction } from '../domain/historyTypes';
import { useTransactionHistory } from '../hooks/useTransactionHistory';

function formatRelativeTime(timestampSeconds: number): string {
  const deltaMs = Date.now() - timestampSeconds * 1000;
  const minutes = Math.floor(deltaMs / 60_000);

  if (minutes < 1) return 'Just now';

  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);

  return `${days}d ago`;
}

function formatAmount(transfer: TokenTransfer): string {
  const sign = transfer.direction === 'out' ? '−' : '+';

  return `${sign}${transfer.amount} ${transfer.symbol}`;
}

function primaryTransfer(transaction: Transaction): TokenTransfer | null {
  return transaction.to ?? transaction.from ?? transaction.tokenTransfers[0] ?? null;
}

function titleFor(transaction: Transaction): string {
  if (transaction.description !== undefined && transaction.description.length > 0) {
    return transaction.description;
  }

  const type = transaction.type.toLowerCase();

  if (type.includes('swap')) return 'Swap';

  if (type.includes('transfer') || type.includes('send')) return 'Transfer';

  return transaction.type;
}

const TransactionRow = memo(function TransactionRow({ transaction }: { transaction: Transaction }) {
  const transfer = primaryTransfer(transaction);
  const isOutgoing = transfer?.direction === 'out';
  const iconName = isOutgoing ? 'arrow-up' : 'arrow-down';
  const iconColor = isOutgoing ? palette.brandRed : '#4ADE80';

  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name={iconName} size={18} color={iconColor} />
      </View>

      <View style={styles.rowBody}>
        <AppText style={styles.rowTitle}>{titleFor(transaction)}</AppText>
        <AppText style={styles.rowSubtitle}>{formatRelativeTime(transaction.timestamp)}</AppText>
      </View>

      {transfer !== null ? (
        <AppText style={[styles.rowAmount, { color: isOutgoing ? palette.sand : '#4ADE80' }]}>
          {formatAmount(transfer)}
        </AppText>
      ) : null}
    </View>
  );
});

export const HistoryScreen = memo(function HistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { transactions, isLoading, isLoadingMore, error, hasMore, refresh, loadMore } = useTransactionHistory();

  const handleClose = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/portfolio');
    }
  }, [router]);

  const handleEndReached = useCallback(() => {
    if (hasMore) {
      void loadMore();
    }
  }, [hasMore, loadMore]);

  const renderItem = useCallback(({ item }: { item: Transaction }) => <TransactionRow transaction={item} />, []);
  const keyExtractor = useCallback((item: Transaction) => item.signature, []);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close history" onPress={handleClose} style={styles.closeBtn}>
          <Ionicons name="close" size={22} color={palette.sand} />
        </Pressable>
        <AppText style={styles.title}>Transaction History</AppText>
        <View style={styles.closeBtn} />
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.sand} />
        </View>
      ) : error !== null ? (
        <View style={styles.center}>
          <AppText style={styles.emptyText}>{error}</AppText>
          <Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.retryBtn}>
            <AppText style={styles.retryText}>Retry</AppText>
          </Pressable>
        </View>
      ) : transactions.length === 0 ? (
        <View style={styles.center}>
          <AppText style={styles.emptyText}>No transactions yet.</AppText>
        </View>
      ) : (
        <LegendList
          style={styles.list}
          data={transactions}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          estimatedItemSize={68}
          recycleItems
          onEndReached={handleEndReached}
          ListFooterComponent={
            isLoadingMore ? (
              <View style={styles.footer}>
                <ActivityIndicator color={palette.sand} />
              </View>
            ) : null
          }
          contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(insets.bottom, 24) }]}
          showsVerticalScrollIndicator={false}
        />
      )}
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  title: {
    color: palette.sand,
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
  rowSubtitle: {
    color: '#939393',
    fontFamily: Fonts.regular,
    fontSize: 12,
  },
  rowAmount: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyText: {
    color: '#939393',
    fontFamily: Fonts.regular,
    fontSize: 14,
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  retryText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
});
