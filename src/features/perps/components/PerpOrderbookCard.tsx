import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { formatPrice } from '@/features/token-details/domain/tokenFormatters';
import type { PerpOrderbook } from '../domain/perpTypes';

type PerpOrderbookCardProps = {
  orderbook: PerpOrderbook | null;
  isLive?: boolean;
};

const VISIBLE_LEVELS = 10;

const SKELETON_ROWS = [0, 1, 2, 3, 4, 5, 6, 7];

function formatSize(size: number): string {
  if (size >= 1_000_000) {
    return `${(size / 1_000_000).toFixed(2)}M`;
  }

  if (size >= 1_000) {
    return `${(size / 1_000).toFixed(2)}K`;
  }

  return size >= 10 ? size.toFixed(1) : size.toFixed(2);
}

/**
 * Live Phoenix L2 order book rendered directly on the screen background (no card container).
 */
export const PerpOrderbookCard = memo(function PerpOrderbookCard({
  orderbook,
  isLive = false,
}: PerpOrderbookCardProps) {
  const bids = orderbook?.bids.slice(0, VISIBLE_LEVELS) ?? [];
  const asks = orderbook?.asks.slice(0, VISIBLE_LEVELS) ?? [];

  const maxDepth = useMemo(() => {
    const bidMax = bids[bids.length - 1]?.total ?? 0;
    const askMax = asks[asks.length - 1]?.total ?? 0;

    return Math.max(bidMax, askMax, 1);
  }, [bids, asks]);

  const rowCount = Math.max(bids.length, asks.length);

  return (
    <View style={styles.container}>
      <View style={styles.metaRow}>
        <View style={styles.liveBadge}>
          <View style={[styles.liveDot, isLive ? styles.liveDotOn : styles.liveDotOff]} />
          <AppText style={styles.metaText}>{isLive ? 'Live' : 'Connecting'}</AppText>
        </View>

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
        <View style={styles.rowsContainer}>
          {SKELETON_ROWS.map((idx) => (
            <View key={`ob-skel-${idx}`} style={styles.bookRow}>
              <View style={styles.skeletonHalf} />
              <View style={styles.skeletonHalf} />
            </View>
          ))}
        </View>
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
  },
  spreadText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
    fontVariant: ['tabular-nums'],
  },
  columnsHeader: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  halfHeader: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  colLabel: {
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  rowsContainer: {
    gap: 3,
  },
  bookRow: {
    flexDirection: 'row',
    gap: 10,
    height: 27,
  },
  skeletonHalf: {
    flex: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  halfSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    borderRadius: 4,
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
});
