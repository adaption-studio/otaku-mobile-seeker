import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { formatPrice } from '@/features/token-details/domain/tokenFormatters';
import type { PerpOrderbook } from '../domain/perpTypes';

type PerpOrderbookCardProps = {
  orderbook: PerpOrderbook | null;
};

function formatSize(size: number): string {
  if (size >= 1_000) {
    return `${(size / 1_000).toFixed(2)}K`;
  }

  return size >= 10 ? size.toFixed(1) : size.toFixed(2);
}

export const PerpOrderbookCard = memo(function PerpOrderbookCard({
  orderbook,
}: PerpOrderbookCardProps) {
  const bids = orderbook?.bids.slice(0, 6) ?? [];
  const asks = orderbook?.asks.slice(0, 6) ?? [];

  const maxDepth = useMemo(() => {
    const bidMax = bids[bids.length - 1]?.total ?? 0;
    const askMax = asks[asks.length - 1]?.total ?? 0;

    return Math.max(bidMax, askMax, 1);
  }, [bids, asks]);

  const rowCount = Math.max(bids.length, asks.length);

  return (
    <AppSquircle
      borderRadius={24}
      borderSmoothing={1}
      backgroundColor="#202020"
      borderWidth={1}
      borderColor="rgba(255, 255, 255, 0.06)"
      style={styles.card}
    >
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <AppText style={styles.title}>Live Order Book</AppText>
          {orderbook && orderbook.spreadPct > 0 ? (
            <AppText style={styles.spreadText}>
              Spread {orderbook.spreadPct.toFixed(3)}%
            </AppText>
          ) : null}
        </View>

        <View style={styles.columnsHeader}>
          <View style={styles.halfHeader}>
            <AppText style={styles.colLabel}>Size</AppText>
            <AppText style={styles.colLabel}>Bid</AppText>
          </View>
          <View style={styles.halfHeader}>
            <AppText style={styles.colLabel}>Ask</AppText>
            <AppText style={styles.colLabel}>Size</AppText>
          </View>
        </View>

        {rowCount === 0 ? (
          <AppText style={styles.emptyText}>Loading live order book...</AppText>
        ) : (
          <View style={styles.rowsContainer}>
            {Array.from({ length: rowCount }).map((_, idx) => {
              const bid = bids[idx];
              const ask = asks[idx];
              const bidWidthPct = bid ? Math.min(100, (bid.total / maxDepth) * 100) : 0;
              const askWidthPct = ask ? Math.min(100, (ask.total / maxDepth) * 100) : 0;

              return (
                <View key={`ob-row-${idx}`} style={styles.bookRow}>
                  <View style={styles.halfSide}>
                    {bid ? (
                      <>
                        <View
                          style={[
                            styles.depthBarBid,
                            { width: `${bidWidthPct.toFixed(1)}%` },
                          ]}
                        />
                        <AppText style={styles.sizeText}>{formatSize(bid.size)}</AppText>
                        <AppText style={styles.bidPriceText}>{formatPrice(bid.price)}</AppText>
                      </>
                    ) : null}
                  </View>

                  <View style={styles.halfSide}>
                    {ask ? (
                      <>
                        <View
                          style={[
                            styles.depthBarAsk,
                            { width: `${askWidthPct.toFixed(1)}%` },
                          ]}
                        />
                        <AppText style={styles.askPriceText}>{formatPrice(ask.price)}</AppText>
                        <AppText style={styles.sizeText}>{formatSize(ask.size)}</AppText>
                      </>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </AppSquircle>
  );
});

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 19,
    marginBottom: 16,
    backgroundColor: '#202020',
    borderRadius: 24,
  },
  content: {
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: palette.white,
  },
  spreadText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.5)',
    fontVariant: ['tabular-nums'],
  },
  columnsHeader: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  halfHeader: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  colLabel: {
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  rowsContainer: {
    gap: 4,
  },
  bookRow: {
    flexDirection: 'row',
    gap: 12,
    height: 26,
  },
  halfSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    borderRadius: 6,
    overflow: 'hidden',
    position: 'relative',
  },
  depthBarBid: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(39, 200, 64, 0.14)',
  },
  depthBarAsk: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 75, 75, 0.14)',
  },
  sizeText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.72)',
    fontVariant: ['tabular-nums'],
  },
  bidPriceText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12.5,
    color: '#27C840',
    fontVariant: ['tabular-nums'],
  },
  askPriceText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12.5,
    color: '#FF4B4B',
    fontVariant: ['tabular-nums'],
  },
  emptyText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.45)',
    textAlign: 'center',
    paddingVertical: 14,
  },
});
