import * as Clipboard from 'expo-clipboard';
import { memo, useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { formatPrice } from '@/features/token-details/domain/tokenFormatters';
import { useNotification } from '@/shared/providers/NotificationProvider';
import type { PerpTradeFill } from '../domain/perpTypes';

type PerpTransactionsListProps = {
  symbol: string;
  trades: readonly PerpTradeFill[];
  isLive?: boolean;
};

function formatTradeSize(size: number): string {
  if (size >= 1_000_000) {
    return `${(size / 1_000_000).toFixed(2)}M`;
  }

  if (size >= 1_000) {
    return `${(size / 1_000).toFixed(2)}K`;
  }

  if (size >= 10) {
    return size.toFixed(2);
  }

  if (size >= 0.01) {
    return size.toFixed(3);
  }

  return size.toFixed(4);
}

function formatTradeTime(timestampMs: number): string {
  const date = new Date(timestampMs);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');

  return `${hh}:${mm}:${ss}`;
}

/**
 * Live Phoenix market transactions (fills) tape rendered directly on the screen background.
 */
export const PerpTransactionsList = memo(function PerpTransactionsList({
  symbol,
  trades,
  isLive = false,
}: PerpTransactionsListProps) {
  const { showSuccess } = useNotification();

  const handleCopySignature = useCallback(
    (signature: string | undefined) => {
      if (signature === undefined || signature.length === 0) {
        return;
      }

      void Clipboard.setStringAsync(signature)
        .then(() => {
          showSuccess('Signature copied', `${signature.slice(0, 8)}…${signature.slice(-6)}`);
        })
        .catch(() => {});
    },
    [showSuccess],
  );

  return (
    <View style={styles.container}>
      <View style={styles.metaRow}>
        <View style={styles.liveBadge}>
          <View style={[styles.liveDot, isLive ? styles.liveDotOn : styles.liveDotOff]} />
          <AppText style={styles.metaText}>
            {isLive ? 'Live Tape' : 'Connecting'}
          </AppText>
        </View>
        {trades.length > 0 ? (
          <AppText style={styles.metaText}>{trades.length} recent</AppText>
        ) : null}
      </View>

      <View style={styles.columnsHeader}>
        <AppText style={[styles.colLabel, styles.priceCol]}>Price</AppText>
        <AppText style={[styles.colLabel, styles.sizeCol]}>Size ({symbol})</AppText>
        <AppText style={[styles.colLabel, styles.timeCol]}>Time</AppText>
      </View>

      {trades.length === 0 ? (
        <View style={styles.emptyState}>
          <AppText style={styles.emptyText}>
            Listening for live {symbol}-PERP trades…
          </AppText>
        </View>
      ) : (
        <View style={styles.rowsContainer}>
          {trades.map((trade) => {
            const isBuy = trade.side === 'buy';

            return (
              <Pressable
                key={trade.id}
                accessibilityRole="button"
                accessibilityLabel={`${isBuy ? 'Buy' : 'Sell'} ${formatTradeSize(trade.sizeBase)} ${symbol} at ${formatPrice(trade.price)}`}
                onPress={() => handleCopySignature(trade.signature)}
                style={({ pressed }) => [styles.tradeRow, pressed && styles.rowPressed]}
              >
                <AppText
                  style={[
                    styles.priceText,
                    styles.priceCol,
                    isBuy ? styles.buyColor : styles.sellColor,
                  ]}
                >
                  {formatPrice(trade.price)}
                </AppText>

                <AppText style={[styles.sizeText, styles.sizeCol]}>
                  {formatTradeSize(trade.sizeBase)}
                </AppText>

                <AppText style={[styles.timeText, styles.timeCol]}>
                  {formatTradeTime(trade.timestampMs)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 22,
    paddingBottom: 16,
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  liveDotOn: {
    backgroundColor: '#27C840',
  },
  liveDotOff: {
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  metaText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
    fontVariant: ['tabular-nums'],
  },
  columnsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  colLabel: {
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  rowsContainer: {
    gap: 2,
  },
  tradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 29,
    borderRadius: 4,
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  priceCol: {
    flex: 1.15,
    textAlign: 'left',
  },
  sizeCol: {
    flex: 1,
    textAlign: 'right',
  },
  timeCol: {
    flex: 0.9,
    textAlign: 'right',
  },
  priceText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  buyColor: {
    color: '#27C840',
  },
  sellColor: {
    color: '#FF4B4B',
  },
  sizeText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.82)',
    fontVariant: ['tabular-nums'],
  },
  timeText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.45)',
    fontVariant: ['tabular-nums'],
  },
  emptyState: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.45)',
  },
});
