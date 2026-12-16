import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, ToastAndroid, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { OtakuCard } from '../../domain/structuredOutputSchema';
import {
  ChangeBadge,
  ChatCardSurface,
  safeOpenHttpsUrl,
  TokenAvatar,
  useCardCurrencyFormatters,
  WebCardHeader,
} from './CardPrimitives';

type PortfolioSnapshotCardData = Extract<OtakuCard, { type: 'portfolio_snapshot' }>;

type WalletPreviewCardData = Extract<OtakuCard, { type: 'wallet_preview' }>;

type WalletTxHistoryCardData = Extract<OtakuCard, { type: 'wallet_tx_history' }>;

function shortWallet(addr: string): string {
  if (addr.length <= 10) {
    return addr;
  }

  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

function formatTxTime(unixSeconds: number): string {
  if (!Number.isFinite(unixSeconds) || unixSeconds <= 0) {
    return '';
  }

  const date = new Date(unixSeconds > 1e11 ? unixSeconds : unixSeconds * 1000);

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const PortfolioSnapshotChatCard = memo(function PortfolioSnapshotChatCard({
  card,
}: {
  card: PortfolioSnapshotCardData;
}) {
  const { formatPrice } = useCardCurrencyFormatters();

  const pills = [
    { label: formatPrice(card.totalValueUsd) },
    ...(card.change24hPct !== null
      ? [
          {
            label: `${card.change24hPct >= 0 ? '+' : ''}${card.change24hPct.toFixed(2)}% (24h)`,
            tone: card.change24hPct >= 0 ? ('green' as const) : ('red' as const),
          },
        ]
      : []),
  ];

  return (
    <ChatCardSurface>
      <WebCardHeader title="Portfolio Performance Snapshot" pills={pills} />

      {card.allocations.length > 0 ? (
        <View style={styles.allocCard}>
          <AppText style={styles.sectionLabel}>Asset Allocation</AppText>
          <View style={styles.allocBar}>
            {card.allocations.map((item) => (
              <View
                key={`${item.mintAddress}-${item.symbol}`}
                style={[
                  styles.allocSegment,
                  {
                    flex: Math.max(4, Math.round(item.percentage)),
                    backgroundColor: item.color || '#3B82F6',
                  },
                ]}
              />
            ))}
          </View>

          <View style={styles.legendWrap}>
            {card.allocations.map((item) => (
              <Pressable
                key={`legend-${item.mintAddress}-${item.symbol}`}
                onPress={() => router.push(`/(app)/token/${encodeURIComponent(item.mintAddress)}`)}
                style={styles.legendChip}
              >
                <View style={[styles.legendDot, { backgroundColor: item.color || '#3B82F6' }]} />
                <AppText style={styles.legendText}>
                  {item.symbol} {item.percentage.toFixed(0)}%
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {card.topMovers.length > 0 ? (
        <View style={styles.moversWrap}>
          <AppText style={styles.sectionLabel}>Top Movers (24h)</AppText>
          <View style={styles.moversRow}>
            {card.topMovers.slice(0, 3).map((mover) => (
              <Pressable
                key={mover.mintAddress}
                onPress={() => router.push(`/(app)/token/${encodeURIComponent(mover.mintAddress)}`)}
                style={styles.moverBox}
              >
                <AppText style={styles.moverSymbol}>{mover.symbol}</AppText>
                <ChangeBadge value={mover.change24hPct} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </ChatCardSurface>
  );
});

export const WalletPreviewChatCard = memo(function WalletPreviewChatCard({
  card,
}: {
  card: WalletPreviewCardData;
}) {
  const { formatPrice, formatCompact } = useCardCurrencyFormatters();

  return (
    <ChatCardSurface>
      <View style={styles.walletHead}>
        <AppText style={styles.webTitle}>Wallet Portfolio Analysis</AppText>

        <Pressable
          onPress={() => {
            void Clipboard.setStringAsync(card.address);
            ToastAndroid.show('Address copied', ToastAndroid.SHORT);
          }}
          style={styles.addrPill}
        >
          <AppText style={styles.addrText}>
            {card.domainName ?? shortWallet(card.address)}
          </AppText>
          <Ionicons name="copy-outline" size={12} color="rgba(255,255,255,0.7)" />
        </Pressable>
      </View>

      <View style={styles.netWorthBox}>
        <View>
          <AppText style={styles.subLabel}>Total Balance</AppText>
          <AppText style={styles.totalBalanceValue}>{formatPrice(card.totalValueUsd)}</AppText>
        </View>
        <View style={styles.solPill}>
          <AppText style={styles.solText}>{card.solBalance.toFixed(4)} SOL</AppText>
        </View>
      </View>

      {card.holdings.length > 0 ? (
        <View style={styles.sectionList}>
          <AppText style={styles.sectionLabel}>Top Holdings</AppText>
          {card.holdings.slice(0, 5).map((holding) => (
            <Pressable
              key={`${holding.mintAddress}-${holding.symbol}`}
              onPress={() => router.push(`/(app)/token/${encodeURIComponent(holding.mintAddress)}`)}
              style={styles.listRow}
            >
              <TokenAvatar uri={holding.logoUrl} label={holding.symbol} size={28} />
              <View style={styles.rowCenter}>
                <AppText style={styles.rowPrimary}>{holding.symbol}</AppText>
                <AppText style={styles.rowSecondary}>{holding.amount}</AppText>
              </View>
              <AppText style={styles.rowPrimary}>{formatCompact(holding.valueUsd)}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}

      {card.recentActivity.length > 0 ? (
        <View style={styles.sectionList}>
          <AppText style={styles.sectionLabel}>Recent Activity</AppText>
          {card.recentActivity.slice(0, 4).map((act, idx) => (
            <Pressable
              key={`${act.signature ?? idx}-${act.timeAgo}`}
              onPress={() => {
                if (act.signature) {
                  void safeOpenHttpsUrl(`https://solscan.io/tx/${encodeURIComponent(act.signature)}`);
                }
              }}
              style={styles.listRow}
            >
              <AppText style={styles.txBadge}>{act.activityType.toUpperCase()}</AppText>
              <AppText style={styles.rowSecondary} numberOfLines={1}>
                {act.description}
              </AppText>
              <AppText style={styles.timeText}>{act.timeAgo}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </ChatCardSurface>
  );
});

export const WalletTxHistoryChatCard = memo(function WalletTxHistoryChatCard({
  card,
}: {
  card: WalletTxHistoryCardData;
}) {
  return (
    <ChatCardSurface>
      <WebCardHeader
        title="Transactions"
        pills={[{ label: shortWallet(card.walletAddress) }]}
      />

      <View style={styles.sectionList}>
        {card.transactions.slice(0, 6).map((tx) => {
          const upperType = tx.txType.toUpperCase();

          const typeTone = upperType.includes('SWAP')
            ? styles.txTypeGreen
            : upperType.includes('TRANSFER')
              ? styles.txTypeBlue
              : styles.txTypeAmber;

          return (
            <Pressable
              key={tx.signature}
              onPress={() => {
                void safeOpenHttpsUrl(`https://solscan.io/tx/${encodeURIComponent(tx.signature)}`);
              }}
              style={({ pressed }) => [styles.txCard, pressed && styles.pressed]}
            >
              <View style={styles.txTopRow}>
                <AppText style={typeTone}>{tx.txType}</AppText>
                <AppText style={styles.timeText}>{formatTxTime(tx.timestamp)}</AppText>
              </View>

              <AppText style={styles.txDesc} numberOfLines={2}>
                {tx.description}
              </AppText>

              {tx.inputAmount || tx.outputAmount ? (
                <View style={styles.txAmountsRow}>
                  {tx.inputAmount && tx.inputSymbol ? (
                    <AppText style={styles.txOut}>
                      -{tx.inputAmount} {tx.inputSymbol}
                    </AppText>
                  ) : null}
                  {tx.outputAmount && tx.outputSymbol ? (
                    <AppText style={styles.txIn}>
                      +{tx.outputAmount} {tx.outputSymbol}
                    </AppText>
                  ) : null}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </ChatCardSurface>
  );
});

const styles = StyleSheet.create({
  webTitle: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  allocCard: {
    backgroundColor: '#252525',
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  heroValue: {
    fontFamily: Fonts.displayBold,
    fontSize: 20,
    color: '#FFFFFF',
  },
  allocBar: {
    height: 10,
    borderRadius: 5,
    flexDirection: 'row',
    overflow: 'hidden',
    gap: 2,
  },
  allocSegment: {
    height: '100%',
    borderRadius: 4,
  },
  legendWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1E1E1E',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 100,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  moversWrap: {
    gap: 8,
  },
  moversRow: {
    flexDirection: 'row',
    gap: 8,
  },
  moverBox: {
    flex: 1,
    backgroundColor: '#252525',
    borderRadius: 12,
    padding: 8,
    alignItems: 'center',
    gap: 4,
  },
  moverSymbol: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  walletHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  addrPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 100,
  },
  addrText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  netWorthBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#14261B',
    borderWidth: 1,
    borderColor: 'rgba(48, 209, 88, 0.25)',
    borderRadius: 14,
    padding: 12,
  },
  subLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#8CE9A5',
  },
  totalBalanceValue: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: '#30D158',
    marginTop: 2,
  },
  solPill: {
    backgroundColor: 'rgba(153, 69, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(153, 69, 255, 0.35)',
    borderRadius: 100,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  solText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#D8B4FE',
  },
  sectionList: {
    gap: 6,
  },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#252525',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  rowCenter: {
    flex: 1,
    minWidth: 0,
  },
  rowPrimary: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  rowSecondary: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  txBadge: {
    fontFamily: Fonts.medium,
    fontSize: 10.5,
    color: '#0088FF',
    backgroundColor: 'rgba(0, 136, 255, 0.14)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  timeText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  txCard: {
    backgroundColor: '#252525',
    borderRadius: 14,
    padding: 10,
    gap: 4,
  },
  txTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  txTypeGreen: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#27C840',
  },
  txTypeBlue: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#0088FF',
  },
  txTypeAmber: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#FEBC2F',
  },
  txDesc: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  txAmountsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 2,
  },
  txOut: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#FF453A',
  },
  txIn: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#30D158',
  },
  pressed: {
    opacity: 0.78,
  },
});
