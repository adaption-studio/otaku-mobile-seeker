import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import {
  formatOrderbookQuantity,
  formatPerpAxisPrice,
} from '../domain/perpChartFormatters';
import {
  PERP_ORDERBOOK_DEPTH,
  type PerpOrderbook,
  type PerpOrderbookMetricMode,
} from '../domain/perpTypes';

type PerpOrderbookCardProps = {
  readonly orderbook: PerpOrderbook | null;
  readonly symbol?: string;
  readonly isLive?: boolean;
};

const SKELETON_ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

/**
 * Deep 18-level Phoenix L2 quant order book with Hyperliquid-style Total / Size toggle.
 */
export const PerpOrderbookCard = memo(function PerpOrderbookCard({
  orderbook,
  symbol,
  isLive = false,
}: PerpOrderbookCardProps) {
  const [metricMode, setMetricMode] = useState<PerpOrderbookMetricMode>('total');

  const bids = orderbook?.bids.slice(0, PERP_ORDERBOOK_DEPTH) ?? [];
  const asks = orderbook?.asks.slice(0, PERP_ORDERBOOK_DEPTH) ?? [];

  const maxBarDenominator = useMemo(() => {
    if (metricMode === 'total') {
      const bidMax = bids[bids.length - 1]?.total ?? 0;
      const askMax = asks[asks.length - 1]?.total ?? 0;

      return Math.max(bidMax, askMax, 1e-8);
    }

    let maxSingle = 0;

    for (const level of bids) {
      if (level.size > maxSingle) {
        maxSingle = level.size;
      }
    }

    for (const level of asks) {
      if (level.size > maxSingle) {
        maxSingle = level.size;
      }
    }

    return Math.max(maxSingle, 1e-8);
  }, [bids, asks, metricMode]);

  const rowCount = Math.max(bids.length, asks.length);
  const unitSuffix = symbol && symbol.length > 0 ? ` (${symbol})` : '';
  const qtyColumnLabel = metricMode === 'total' ? `Total${unitSuffix}` : `Size${unitSuffix}`;

  return (
    <View style={styles.container}>
      <View style={styles.metaRow}>
        <View style={styles.metaLeft}>
          <View style={styles.liveBadge}>
            <View style={[styles.liveDot, isLive ? styles.liveDotOn : styles.liveDotOff]} />
            <AppText style={styles.metaText}>{isLive ? 'Live L2' : 'Connecting'}</AppText>
          </View>

          {orderbook && orderbook.spreadPct > 0 ? (
            <AppText style={styles.spreadText}>
              Spread {formatPerpAxisPrice(orderbook.spreadUsd)} ({orderbook.spreadPct.toFixed(3)}%)
            </AppText>
          ) : null}
        </View>

        {/* Concentric segmented toggle: inner radius 7 + padding 2 = outer radius 9 */}
        <View style={styles.metricToggleOuter}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: metricMode === 'total' }}
            hitSlop={8}
            onPress={() => setMetricMode('total')}
            style={({ pressed }) => [
              styles.metricToggleChip,
              metricMode === 'total' && styles.metricToggleChipActive,
              pressed && styles.scalePressed,
            ]}
          >
            <AppText
              style={[
                styles.metricToggleText,
                metricMode === 'total' && styles.metricToggleTextActive,
              ]}
            >
              Total
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: metricMode === 'size' }}
            hitSlop={8}
            onPress={() => setMetricMode('size')}
            style={({ pressed }) => [
              styles.metricToggleChip,
              metricMode === 'size' && styles.metricToggleChipActive,
              pressed && styles.scalePressed,
            ]}
          >
            <AppText
              style={[
                styles.metricToggleText,
                metricMode === 'size' && styles.metricToggleTextActive,
              ]}
            >
              Size
            </AppText>
          </Pressable>
        </View>
      </View>

      <View style={styles.columnsHeader}>
        <View style={styles.halfHeader}>
          <AppText numberOfLines={1} style={styles.colLabel}>
            {qtyColumnLabel}
          </AppText>
          <AppText style={styles.colLabel}>Price</AppText>
        </View>
        <View style={styles.halfHeader}>
          <AppText style={styles.colLabel}>Price</AppText>
          <AppText numberOfLines={1} style={styles.colLabel}>
            {qtyColumnLabel}
          </AppText>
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
            const bidMetric = bid ? (metricMode === 'total' ? bid.total : bid.size) : 0;
            const askMetric = ask ? (metricMode === 'total' ? ask.total : ask.size) : 0;
            const bidWidthPct = bid ? Math.min(100, (bidMetric / maxBarDenominator) * 100) : 0;
            const askWidthPct = ask ? Math.min(100, (askMetric / maxBarDenominator) * 100) : 0;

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
                      <AppText style={styles.sizeText}>
                        {formatOrderbookQuantity(bidMetric)}
                      </AppText>
                      <AppText style={styles.bidPriceText}>
                        {formatPerpAxisPrice(bid.price)}
                      </AppText>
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
                      <AppText style={styles.askPriceText}>
                        {formatPerpAxisPrice(ask.price)}
                      </AppText>
                      <AppText style={styles.sizeText}>
                        {formatOrderbookQuantity(askMetric)}
                      </AppText>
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
    paddingHorizontal: 18,
    paddingBottom: 16,
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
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
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  spreadText: {
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.48)',
    fontVariant: ['tabular-nums'],
  },
  metricToggleOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 9,
    padding: 2,
    gap: 2,
  },
  metricToggleChip: {
    minHeight: 26,
    paddingHorizontal: 10,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricToggleChipActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  metricToggleText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.48)',
  },
  metricToggleTextActive: {
    color: palette.white,
  },
  scalePressed: {
    transform: [{ scale: 0.96 }],
  },
  columnsHeader: {
    flexDirection: 'row',
    gap: 8,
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
    gap: 2,
  },
  bookRow: {
    flexDirection: 'row',
    gap: 8,
    height: 24,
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
    borderRadius: 3,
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
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.78)',
    fontVariant: ['tabular-nums'],
  },
  bidPriceText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    color: '#27C840',
    fontVariant: ['tabular-nums'],
  },
  askPriceText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    color: '#FF4B4B',
    fontVariant: ['tabular-nums'],
  },
});
