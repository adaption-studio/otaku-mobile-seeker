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
  PrimaryCardButton,
  safeOpenHttpsUrl,
  StatPill,
  TokenAvatar,
  useCardCurrencyFormatters,
  WebCardHeader,
} from './CardPrimitives';

type TransactionReceiptCardData = Extract<OtakuCard, { type: 'transaction_receipt' }>;

type PnlOverviewCardData = Extract<OtakuCard, { type: 'pnl_overview' }>;

function shortSig(sig: string): string {
  if (sig.length <= 14) {
    return sig;
  }

  return `${sig.slice(0, 6)}...${sig.slice(-6)}`;
}

function formatReceiptTime(unixSeconds: number | null): string {
  if (unixSeconds === null || !Number.isFinite(unixSeconds) || unixSeconds <= 0) {
    return 'Just now';
  }

  const date = new Date(unixSeconds > 1e11 ? unixSeconds : unixSeconds * 1000);

  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const TransactionReceiptChatCard = memo(function TransactionReceiptChatCard({
  card,
}: {
  card: TransactionReceiptCardData;
}) {
  const statusTone =
    card.status === 'confirmed' ? 'green' : card.status === 'failed' ? 'red' : 'amber';

  const statusLabel =
    card.status === 'confirmed' ? 'Confirmed' : card.status === 'failed' ? 'Failed' : 'Pending';

  const solscanTarget =
    card.solscanUrl ?? `https://solscan.io/tx/${encodeURIComponent(card.signature)}`;

  return (
    <ChatCardSurface>
      <WebCardHeader
        title="Transaction Receipt"
        pills={[
          { label: statusLabel, tone: statusTone },
          { label: card.txType.toUpperCase() },
          ...(card.protocol ? [{ label: card.protocol }] : []),
        ]}
      />

      <AppText style={styles.description} numberOfLines={3}>
        {card.description}
      </AppText>

      {card.inputSymbol !== null && card.outputSymbol !== null ? (
        <View style={styles.transferBox}>
          <AppText style={styles.transferOut} numberOfLines={1}>
            -{card.inputAmount ?? ''} {card.inputSymbol}
          </AppText>
          <Ionicons name="arrow-forward" size={14} color="rgba(255,255,255,0.5)" />
          <AppText style={styles.transferIn} numberOfLines={1}>
            +{card.outputAmount ?? ''} {card.outputSymbol}
          </AppText>
        </View>
      ) : null}

      <View style={styles.statsRow}>
        <StatPill label="Signature" value={shortSig(card.signature)} />
        <StatPill
          label="Fee"
          value={card.feeSol !== null ? `${card.feeSol.toFixed(6)} SOL` : 'N/A'}
        />
        <StatPill label="Time" value={formatReceiptTime(card.timestamp)} />
      </View>

      <View style={styles.actionsRow}>
        <PrimaryCardButton
          label="Copy Sig"
          tone="neutral"
          icon="copy-outline"
          onPress={() => {
            void Clipboard.setStringAsync(card.signature);
            ToastAndroid.show('Signature copied', ToastAndroid.SHORT);
          }}
        />
        <PrimaryCardButton
          label="Solscan"
          tone="neutral"
          icon="open-outline"
          onPress={() => {
            void safeOpenHttpsUrl(solscanTarget);
          }}
        />
      </View>
    </ChatCardSurface>
  );
});

export const PnlOverviewChatCard = memo(function PnlOverviewChatCard({
  card,
}: {
  card: PnlOverviewCardData;
}) {
  const { formatPrice } = useCardCurrencyFormatters();
  const isPositive = card.totalPnlUsd >= 0;

  return (
    <ChatCardSurface>
      <WebCardHeader
        title="Wallet PnL Overview"
        pills={[
          {
            label: `${isPositive ? '+' : '-'}${formatPrice(Math.abs(card.totalPnlUsd))}`,
            tone: isPositive ? 'green' : 'red',
          },
          { label: card.timeframeLabel },
        ]}
      />

      <View style={styles.statsRow}>
        <StatPill
          label="Realized"
          value={`${card.totalRealizedPnlUsd >= 0 ? '+' : '-'}${formatPrice(Math.abs(card.totalRealizedPnlUsd))}`}
          tone={card.totalRealizedPnlUsd >= 0 ? 'positive' : 'negative'}
        />
        <StatPill
          label="Unrealized"
          value={`${card.totalUnrealizedPnlUsd >= 0 ? '+' : '-'}${formatPrice(Math.abs(card.totalUnrealizedPnlUsd))}`}
          tone={card.totalUnrealizedPnlUsd >= 0 ? 'positive' : 'negative'}
        />
        <StatPill
          label="Win Rate"
          value={card.winRatePct !== null ? `${card.winRatePct.toFixed(0)}%` : `${card.totalTrades} tx`}
        />
      </View>

      {card.topPositions.length > 0 ? (
        <View style={styles.list}>
          {card.topPositions.slice(0, 6).map((pos) => {
            const posWin = pos.pnlUsd >= 0;

            return (
              <Pressable
                key={pos.mintAddress}
                onPress={() => router.push(`/(app)/token/${encodeURIComponent(pos.mintAddress)}`)}
                style={styles.posRow}
              >
                <View style={styles.rowLeft}>
                  <TokenAvatar uri={pos.logoUrl} label={pos.symbol} size={30} />
                  <View style={styles.flexCol}>
                    <AppText style={styles.symbolText} numberOfLines={1}>
                      {pos.symbol}
                    </AppText>
                    <AppText style={styles.subText} numberOfLines={1}>
                      Val {formatPrice(pos.holdingValueUsd)}
                    </AppText>
                  </View>
                </View>

                <View style={styles.alignEnd}>
                  <AppText style={posWin ? styles.pnlPositive : styles.pnlNegative}>
                    {posWin ? '+' : '-'}
                    {formatPrice(Math.abs(pos.pnlUsd))}
                  </AppText>
                  <ChangeBadge value={pos.pnlPct} />
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <AppText style={styles.subText}>No active token positions tracked for this wallet.</AppText>
      )}
    </ChatCardSurface>
  );
});

const styles = StyleSheet.create({
  description: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  transferBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#252525',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  transferOut: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#FF453A',
  },
  transferIn: {
    flex: 1,
    textAlign: 'right',
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#30D158',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  list: {
    gap: 8,
  },
  posRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#252525',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  flexCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  alignEnd: {
    alignItems: 'flex-end',
    gap: 2,
  },
  symbolText: {
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  subText: {
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.56)',
  },
  pnlPositive: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#30D158',
  },
  pnlNegative: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#FF453A',
  },
});
