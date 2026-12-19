import { Canvas, Circle, DashPathEffect, Line, Path, RoundedRect, vec } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { CandleData, ChartMode } from '@/features/token-details/domain/tokenTypes';
import {
  type AutoCloseTimeframe,
  computePriceDomain,
  formatAutoClosePrice,
  getTimeAxisLabels,
  type PriceDomain,
  priceToY,
  yToPrice,
} from '../domain/autoCloseMath';
import type { PerpSide } from '../domain/perpTypes';

const CANDLE_STICK_ICON = require('@/assets/token-details-screen/candle-stick.svg');

const LINE_CHART_ICON = require('@/assets/token-details-screen/line-chart.svg');

const CHART_HEIGHT = 236;

const TOP_INSET = 28;

const BOTTOM_INSET = 28;

const PLOT_HEIGHT = CHART_HEIGHT - TOP_INSET - BOTTOM_INSET;

const CURVE_WIDTH_RATIO = 0.76;

const MIN_ENTRY_GAP_PX = 10;

const DRAG_TRACK_HEIGHT = 48;

const THROTTLE_MS = 24;

const EDGE_AUTOSCROLL_ZONE_PX = 18;

const EDGE_AUTOSCROLL_INTERVAL_MS = 36;

const TIMEFRAMES: readonly AutoCloseTimeframe[] = ['LIVE', '1D', '1W', '1M'];

const GREEN_ACCENT = '#27C840';

const RED_ACCENT = palette.brandRedAlt;

type PerpAutoCloseChartProps = {
  prices: readonly number[];
  candles: readonly CandleData[];
  entryPrice: number;
  side: PerpSide;
  tpPrice: number | null;
  slPrice: number | null;
  timeframe: AutoCloseTimeframe;
  chartMode: ChartMode;
  isLoading?: boolean;
  onSelectTimeframe: (tf: AutoCloseTimeframe) => void;
  onToggleChartMode: () => void;
  onChangeTpPrice: (price: number | null) => void;
  onChangeSlPrice: (price: number | null) => void;
  onAddDefaultTp: () => void;
  onAddDefaultSl: () => void;
  onPressTpPricePill?: () => void;
  onPressSlPricePill?: () => void;
};

type CandleGeometry = {
  readonly key: string;
  readonly wickX: number;
  readonly highY: number;
  readonly lowY: number;
  readonly bodyX: number;
  readonly bodyY: number;
  readonly bodyW: number;
  readonly bodyH: number;
  readonly color: string;
};

/** 2×3 6-dot drag handle icon. */
const SixDotGrip = memo(function SixDotGrip() {
  return (
    <View style={styles.gripGrid}>
      <View style={styles.gripRow}>
        <View style={styles.gripDot} />
        <View style={styles.gripDot} />
      </View>
      <View style={styles.gripRow}>
        <View style={styles.gripDot} />
        <View style={styles.gripDot} />
      </View>
      <View style={styles.gripRow}>
        <View style={styles.gripDot} />
        <View style={styles.gripDot} />
      </View>
    </View>
  );
});

export const PerpAutoCloseChart = memo(function PerpAutoCloseChart({
  prices,
  candles,
  entryPrice,
  side,
  tpPrice,
  slPrice,
  timeframe,
  chartMode,
  isLoading = false,
  onSelectTimeframe,
  onToggleChartMode,
  onChangeTpPrice,
  onChangeSlPrice,
  onAddDefaultTp,
  onAddDefaultSl,
  onPressTpPricePill,
  onPressSlPricePill,
}: PerpAutoCloseChartProps) {
  const { width: windowWidth } = useWindowDimensions();
  const [chartWidth, setChartWidth] = useState(() => Math.max(280, windowWidth));
  const [activeDragKind, setActiveDragKind] = useState<'tp' | 'sl' | null>(null);

  const computedDomain = useMemo(
    () =>
      computePriceDomain({
        prices,
        candles,
        entryPrice,
        tpPrice,
        slPrice,
      }),
    [prices, candles, entryPrice, tpPrice, slPrice],
  );

  const [dragDomain, setDragDomain] = useState<PriceDomain>(computedDomain);
  const frozenDomainRef = useRef<PriceDomain>(computedDomain);
  const lastDragYRef = useRef<number | null>(null);

  useEffect(() => {
    if (activeDragKind === null) {
      frozenDomainRef.current = computedDomain;
      setDragDomain(computedDomain);
    }
  }, [activeDragKind, computedDomain]);

  const activeDomain = activeDragKind !== null ? dragDomain : computedDomain;

  const isLong = side === 'long';
  const tpIsAboveEntry = isLong;
  const slIsAboveEntry = !isLong;

  const entryY = useMemo(
    () => priceToY(entryPrice, activeDomain, PLOT_HEIGHT, TOP_INSET),
    [entryPrice, activeDomain],
  );

  const targetTpY = useMemo(
    () =>
      tpPrice !== null
        ? priceToY(tpPrice, activeDomain, PLOT_HEIGHT, TOP_INSET)
        : tpIsAboveEntry
          ? TOP_INSET + 24
          : TOP_INSET + PLOT_HEIGHT - 24,
    [tpPrice, activeDomain, tpIsAboveEntry],
  );

  const targetSlY = useMemo(
    () =>
      slPrice !== null
        ? priceToY(slPrice, activeDomain, PLOT_HEIGHT, TOP_INSET)
        : slIsAboveEntry
          ? TOP_INSET + 24
          : TOP_INSET + PLOT_HEIGHT - 24,
    [slPrice, activeDomain, slIsAboveEntry],
  );

  const tpY = useSharedValue(targetTpY);
  const slY = useSharedValue(targetSlY);
  const entryYShared = useSharedValue(entryY);
  const tpDragStartY = useSharedValue(targetTpY);
  const slDragStartY = useSharedValue(targetSlY);
  const isDraggingTp = useSharedValue(false);
  const isDraggingSl = useSharedValue(false);
  const lastTpEmitMs = useSharedValue(0);
  const lastSlEmitMs = useSharedValue(0);

  useEffect(() => {
    entryYShared.value = entryY;
  }, [entryY, entryYShared]);

  useEffect(() => {
    if (!isDraggingTp.value) {
      tpY.value = targetTpY;
    }
  }, [targetTpY, tpY, isDraggingTp]);

  useEffect(() => {
    if (!isDraggingSl.value) {
      slY.value = targetSlY;
    }
  }, [targetSlY, slY, isDraggingSl]);

  // Continuous edge auto-range expansion: holding a dragged TP/SL line near the top or bottom
  // of the plot smoothly expands the price scale so users can drag freely up to $90k+ in one gesture.
  useEffect(() => {
    if (activeDragKind === null) {
      return undefined;
    }

    const movesUp = activeDragKind === 'tp' ? tpIsAboveEntry : slIsAboveEntry;

    const timer = setInterval(() => {
      const y = lastDragYRef.current;

      if (y === null) {
        return;
      }

      const cur = frozenDomainRef.current;
      const span = Math.max(cur.max - cur.min, entryPrice * 0.04);

      if (movesUp && y <= TOP_INSET + EDGE_AUTOSCROLL_ZONE_PX) {
        const intensity =
          1 - Math.max(0, y - TOP_INSET) / Math.max(1, EDGE_AUTOSCROLL_ZONE_PX);
        const step = span * (0.025 + 0.065 * intensity);
        const nextMax = Math.min(entryPrice * 1_001, cur.max + step);

        if (nextMax > cur.max) {
          const nextDomain = { min: cur.min, max: nextMax };
          frozenDomainRef.current = nextDomain;
          setDragDomain(nextDomain);
          const nextPrice = yToPrice(y, nextDomain, PLOT_HEIGHT, TOP_INSET);

          if (activeDragKind === 'tp') {
            onChangeTpPrice(nextPrice);
          } else {
            onChangeSlPrice(nextPrice);
          }
        }
      } else if (!movesUp && y >= TOP_INSET + PLOT_HEIGHT - EDGE_AUTOSCROLL_ZONE_PX) {
        const distFromBottom = TOP_INSET + PLOT_HEIGHT - y;
        const intensity =
          1 - Math.max(0, distFromBottom) / Math.max(1, EDGE_AUTOSCROLL_ZONE_PX);
        const step = span * (0.025 + 0.055 * intensity);
        const nextMin = Math.max(entryPrice * 0.001, cur.min - step);

        if (nextMin < cur.min) {
          const nextDomain = { min: nextMin, max: cur.max };
          frozenDomainRef.current = nextDomain;
          setDragDomain(nextDomain);
          const nextPrice = yToPrice(y, nextDomain, PLOT_HEIGHT, TOP_INSET);

          if (activeDragKind === 'tp') {
            onChangeTpPrice(nextPrice);
          } else {
            onChangeSlPrice(nextPrice);
          }
        }
      }
    }, EDGE_AUTOSCROLL_INTERVAL_MS);

    return () => {
      clearInterval(timer);
    };
  }, [
    activeDragKind,
    entryPrice,
    onChangeSlPrice,
    onChangeTpPrice,
    slIsAboveEntry,
    tpIsAboveEntry,
  ]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;

    if (nextWidth > 0) {
      setChartWidth((prev) => (Math.abs(prev - nextWidth) < 1 ? prev : nextWidth));
    }
  }, []);

  const commitTpFromY = useCallback(
    (yVal: number, ended: boolean) => {
      lastDragYRef.current = ended ? null : yVal;
      const nextPrice = yToPrice(
        yVal,
        frozenDomainRef.current,
        PLOT_HEIGHT,
        TOP_INSET,
      );

      onChangeTpPrice(nextPrice);

      if (ended) {
        setActiveDragKind(null);
      }
    },
    [onChangeTpPrice],
  );

  const commitSlFromY = useCallback(
    (yVal: number, ended: boolean) => {
      lastDragYRef.current = ended ? null : yVal;
      const nextPrice = yToPrice(
        yVal,
        frozenDomainRef.current,
        PLOT_HEIGHT,
        TOP_INSET,
      );

      onChangeSlPrice(nextPrice);

      if (ended) {
        setActiveDragKind(null);
      }
    },
    [onChangeSlPrice],
  );

  const beginTpDrag = useCallback((startY: number) => {
    lastDragYRef.current = startY;
    setActiveDragKind('tp');
  }, []);

  const beginSlDrag = useCallback((startY: number) => {
    lastDragYRef.current = startY;
    setActiveDragKind('sl');
  }, []);

  const tpPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .hitSlop({ top: 10, bottom: 10 })
        .minDistance(1)
        .onBegin(() => {
          'worklet';
          isDraggingTp.value = true;
          tpDragStartY.value = tpY.value;
          scheduleOnRN(beginTpDrag, tpY.value);
        })
        .onUpdate((event) => {
          'worklet';
          const rawY = tpDragStartY.value + event.translationY;
          const minBound = tpIsAboveEntry ? TOP_INSET : entryYShared.value + MIN_ENTRY_GAP_PX;

          const maxBound = tpIsAboveEntry
            ? entryYShared.value - MIN_ENTRY_GAP_PX
            : TOP_INSET + PLOT_HEIGHT;

          const clampedY = Math.min(Math.max(rawY, minBound), Math.max(minBound, maxBound));

          tpY.value = clampedY;

          const now = Date.now();

          if (now - lastTpEmitMs.value >= THROTTLE_MS) {
            lastTpEmitMs.value = now;
            scheduleOnRN(commitTpFromY, clampedY, false);
          }
        })
        .onFinalize(() => {
          'worklet';

          if (isDraggingTp.value) {
            isDraggingTp.value = false;
            scheduleOnRN(commitTpFromY, tpY.value, true);
          }
        }),
    [beginTpDrag, commitTpFromY, entryYShared, isDraggingTp, lastTpEmitMs, tpDragStartY, tpIsAboveEntry, tpY],
  );

  const slPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .hitSlop({ top: 10, bottom: 10 })
        .minDistance(1)
        .onBegin(() => {
          'worklet';
          isDraggingSl.value = true;
          slDragStartY.value = slY.value;
          scheduleOnRN(beginSlDrag, slY.value);
        })
        .onUpdate((event) => {
          'worklet';
          const rawY = slDragStartY.value + event.translationY;
          const minBound = slIsAboveEntry ? TOP_INSET : entryYShared.value + MIN_ENTRY_GAP_PX;

          const maxBound = slIsAboveEntry
            ? entryYShared.value - MIN_ENTRY_GAP_PX
            : TOP_INSET + PLOT_HEIGHT;

          const clampedY = Math.min(Math.max(rawY, minBound), Math.max(minBound, maxBound));

          slY.value = clampedY;

          const now = Date.now();

          if (now - lastSlEmitMs.value >= THROTTLE_MS) {
            lastSlEmitMs.value = now;
            scheduleOnRN(commitSlFromY, clampedY, false);
          }
        })
        .onFinalize(() => {
          'worklet';

          if (isDraggingSl.value) {
            isDraggingSl.value = false;
            scheduleOnRN(commitSlFromY, slY.value, true);
          }
        }),
    [beginSlDrag, commitSlFromY, entryYShared, isDraggingSl, lastSlEmitMs, slDragStartY, slIsAboveEntry, slY],
  );

  const tpTrackStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: tpY.value - DRAG_TRACK_HEIGHT * 0.5 }],
  }));

  const slTrackStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slY.value - DRAG_TRACK_HEIGHT * 0.5 }],
  }));

  const tpZoneStyle = useAnimatedStyle(() => {
    const top = Math.min(entryYShared.value, tpY.value);
    const height = Math.max(0, Math.abs(entryYShared.value - tpY.value));

    return {
      top,
      height,
    };
  });

  const slZoneStyle = useAnimatedStyle(() => {
    const top = Math.min(entryYShared.value, slY.value);
    const height = Math.max(0, Math.abs(slY.value - entryYShared.value));

    return {
      top,
      height,
    };
  });

  const seriesPoints = useMemo(() => {
    const baseSeries =
      prices.length >= 2
        ? [...prices.slice(0, -1), entryPrice]
        : [entryPrice * 0.996, entryPrice * 1.003, entryPrice];

    const plotW = chartWidth * CURVE_WIDTH_RATIO;

    return baseSeries.map((val, idx) => ({
      x: (idx / Math.max(1, baseSeries.length - 1)) * plotW,
      y: priceToY(val, activeDomain, PLOT_HEIGHT, TOP_INSET),
    }));
  }, [prices, entryPrice, chartWidth, activeDomain]);

  const splinePath = useMemo(() => {
    if (seriesPoints.length < 2) {
      return null;
    }

    const first = seriesPoints[0];

    if (!first) {
      return null;
    }

    let d = `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;

    for (let i = 0; i < seriesPoints.length - 1; i++) {
      const p0 = seriesPoints[Math.max(0, i - 1)] ?? first;
      const p1 = seriesPoints[i] ?? first;
      const p2 = seriesPoints[i + 1] ?? p1;
      const p3 = seriesPoints[Math.min(seriesPoints.length - 1, i + 2)] ?? p2;

      const tension = 0.32;
      const cp1x = p1.x + (p2.x - p0.x) * tension;
      const cp1y = p1.y + (p2.y - p0.y) * tension;
      const cp2x = p2.x - (p3.x - p1.x) * tension;
      const cp2y = p2.y - (p3.y - p1.y) * tension;

      d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    }

    return d;
  }, [seriesPoints]);

  const candleItems = useMemo<CandleGeometry[]>(() => {
    if (chartMode !== 'candles' || candles.length === 0) {
      return [];
    }

    const plotW = chartWidth * CURVE_WIDTH_RATIO;
    const slotW = plotW / candles.length;
    const bodyW = Math.max(2, Math.min(8, slotW * 0.62));

    return candles.map((candle, idx) => {
      const centerX = idx * slotW + slotW * 0.5;
      const highY = priceToY(candle.high, activeDomain, PLOT_HEIGHT, TOP_INSET);
      const lowY = priceToY(candle.low, activeDomain, PLOT_HEIGHT, TOP_INSET);
      const openY = priceToY(candle.open, activeDomain, PLOT_HEIGHT, TOP_INSET);
      const closeY = priceToY(candle.close, activeDomain, PLOT_HEIGHT, TOP_INSET);
      const isUp = candle.close >= candle.open;

      return {
        key: `c-${idx}`,
        wickX: centerX,
        highY,
        lowY,
        bodyX: centerX - bodyW * 0.5,
        bodyY: Math.min(openY, closeY),
        bodyW,
        bodyH: Math.max(2, Math.abs(closeY - openY)),
        color: isUp ? 'rgba(39, 200, 64, 0.68)' : 'rgba(255, 66, 69, 0.68)',
      };
    });
  }, [chartMode, candles, chartWidth, activeDomain]);

  const tipPoint = seriesPoints[seriesPoints.length - 1] ?? {
    x: chartWidth * CURVE_WIDTH_RATIO,
    y: entryY,
  };

  const timeLabels = useMemo(() => getTimeAxisLabels(timeframe), [timeframe]);

  return (
    <View style={styles.wrapper}>
      {/* Interactive Chart Viewport */}
      <View style={styles.chartViewport} onLayout={handleLayout}>
        {/* Shaded Profit & Loss Regions */}
        {tpPrice !== null ? (
          <Animated.View pointerEvents="none" style={[styles.tpFillZone, tpZoneStyle]} />
        ) : null}

        {slPrice !== null ? (
          <Animated.View pointerEvents="none" style={[styles.slFillZone, slZoneStyle]} />
        ) : null}

        {/* Skia Historical Price Curve / Candles + Dashed Entry Line */}
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          {/* Dashed Entry Reference Line */}
          <Line
            p1={vec(0, entryY)}
            p2={vec(chartWidth, entryY)}
            color="rgba(255, 255, 255, 0.25)"
            strokeWidth={1.25}
          >
            <DashPathEffect intervals={[5, 5]} />
          </Line>

          {chartMode === 'candles' && candleItems.length > 0 ? (
            candleItems.map((item) => (
              <Path
                key={item.key}
                path={`M ${item.wickX.toFixed(1)} ${item.highY.toFixed(1)} L ${item.wickX.toFixed(1)} ${item.lowY.toFixed(1)}`}
                color={item.color}
                style="stroke"
                strokeWidth={1.2}
              />
            ))
          ) : splinePath !== null ? (
            <Path
              path={splinePath}
              color="rgba(255, 255, 255, 0.42)"
              style="stroke"
              strokeWidth={1.85}
              strokeCap="round"
              strokeJoin="round"
            />
          ) : null}

          {chartMode === 'candles' && candleItems.length > 0
            ? candleItems.map((item) => (
                <RoundedRect
                  key={`${item.key}-b`}
                  x={item.bodyX}
                  y={item.bodyY}
                  width={item.bodyW}
                  height={item.bodyH}
                  r={1.5}
                  color={item.color}
                />
              ))
            : null}

          {/* Endpoint Dot on Entry Price */}
          <Circle cx={tipPoint.x} cy={tipPoint.y} r={3.5} color="rgba(255, 255, 255, 0.72)" />
        </Canvas>

        {/* Static Entry Pills (Left "Entry" & Right Price) */}
        <View pointerEvents="none" style={[styles.entryOverlayRow, { top: entryY - 13 }]}>
          <View style={styles.entryBadge}>
            <AppText style={styles.entryBadgeText}>Entry</AppText>
          </View>

          <View style={styles.entryPriceBadge}>
            <AppText style={styles.entryPriceText}>{formatAutoClosePrice(entryPrice)}</AppText>
          </View>
        </View>

        {/* Draggable Take Profit Line & Pills */}
        {tpPrice !== null ? (
          <GestureDetector gesture={tpPanGesture}>
            <Animated.View style={[styles.dragTrack, tpTrackStyle]}>
              <View style={styles.tpLine} />

              <View
                style={[
                  styles.targetPillsRow,
                  tpIsAboveEntry ? styles.pillsAboveLine : styles.pillsBelowLine,
                ]}
              >
                <View style={styles.handlePill}>
                  <SixDotGrip />
                  <AppText style={styles.handleLabel}>Take Profit</AppText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear Take Profit"
                    hitSlop={12}
                    onPress={() => onChangeTpPrice(null)}
                    style={styles.clearTargetBtn}
                  >
                    <AppText style={styles.clearTargetIcon}>✕</AppText>
                  </Pressable>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit Take Profit price"
                  hitSlop={8}
                  onPress={onPressTpPricePill}
                  style={styles.tpPricePill}
                >
                  <AppText style={styles.tpPricePillText}>
                    {formatAutoClosePrice(tpPrice)}
                  </AppText>
                </Pressable>
              </View>
            </Animated.View>
          </GestureDetector>
        ) : (
          <View
            style={[
              styles.restoreChipRow,
              tpIsAboveEntry ? styles.restoreTop : styles.restoreBottom,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add Take Profit"
              onPress={onAddDefaultTp}
              style={({ pressed }) => [styles.restoreChip, pressed && styles.pressedScale]}
            >
              <AppText style={styles.restoreTpText}>+ Take Profit</AppText>
            </Pressable>
          </View>
        )}

        {/* Draggable Stop Loss Line & Pills */}
        {slPrice !== null ? (
          <GestureDetector gesture={slPanGesture}>
            <Animated.View style={[styles.dragTrack, slTrackStyle]}>
              <View style={styles.slLine} />

              <View
                style={[
                  styles.targetPillsRow,
                  slIsAboveEntry ? styles.pillsAboveLine : styles.pillsBelowLine,
                ]}
              >
                <View style={styles.handlePill}>
                  <SixDotGrip />
                  <AppText style={styles.handleLabel}>Stop Loss</AppText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear Stop Loss"
                    hitSlop={12}
                    onPress={() => onChangeSlPrice(null)}
                    style={styles.clearTargetBtn}
                  >
                    <AppText style={styles.clearTargetIcon}>✕</AppText>
                  </Pressable>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit Stop Loss price"
                  hitSlop={8}
                  onPress={onPressSlPricePill}
                  style={styles.slPricePill}
                >
                  <AppText style={styles.slPricePillText}>
                    {formatAutoClosePrice(slPrice)}
                  </AppText>
                </Pressable>
              </View>
            </Animated.View>
          </GestureDetector>
        ) : (
          <View
            style={[
              styles.restoreChipRow,
              slIsAboveEntry ? styles.restoreTop : styles.restoreBottom,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add Stop Loss"
              onPress={onAddDefaultSl}
              style={({ pressed }) => [styles.restoreChip, pressed && styles.pressedScale]}
            >
              <AppText style={styles.restoreSlText}>+ Stop Loss</AppText>
            </Pressable>
          </View>
        )}

        {isLoading ? (
          <View pointerEvents="none" style={styles.loadingBadge}>
            <ActivityIndicator size="small" color="rgba(255,255,255,0.65)" />
          </View>
        ) : null}
      </View>

      {/* Time Axis Row */}
      <View style={styles.timeAxisRow}>
        {timeLabels.map((label) => (
          <AppText key={label} style={styles.timeAxisText}>
            {label}
          </AppText>
        ))}
      </View>

      {/* Timeframe Pills & Chart Mode Toggle */}
      <View style={styles.timeframeBar}>
        <View style={styles.timeframeGroup}>
          {TIMEFRAMES.map((tf) => {
            const isActive = timeframe === tf;

            return (
              <Pressable
                key={tf}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                hitSlop={6}
                onPress={() => onSelectTimeframe(tf)}
                style={[styles.tfPill, isActive && styles.tfPillActive]}
              >
                {tf === 'LIVE' ? <View style={styles.liveDot} /> : null}
                <AppText style={[styles.tfText, isActive && styles.tfTextActive]}>{tf}</AppText>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            chartMode === 'line' ? 'Switch to candlestick chart' : 'Switch to line chart'
          }
          hitSlop={8}
          onPress={onToggleChartMode}
          style={({ pressed }) => [styles.chartModeBtn, pressed && styles.pressedScale]}
        >
          <Image
            source={chartMode === 'line' ? CANDLE_STICK_ICON : LINE_CHART_ICON}
            style={styles.chartModeIcon}
            contentFit="contain"
          />
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  chartViewport: {
    width: '100%',
    height: CHART_HEIGHT,
    position: 'relative',
    overflow: 'hidden',
  },
  tpFillZone: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: 'rgba(39, 200, 64, 0.08)',
  },
  slFillZone: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 66, 69, 0.09)',
  },
  entryOverlayRow: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  entryBadge: {
    backgroundColor: '#242424',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  entryBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.82)',
  },
  entryPriceBadge: {
    backgroundColor: '#242424',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  entryPriceText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 16,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  dragTrack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: DRAG_TRACK_HEIGHT,
    justifyContent: 'center',
  },
  tpLine: {
    width: '100%',
    height: 1.5,
    backgroundColor: GREEN_ACCENT,
  },
  slLine: {
    width: '100%',
    height: 1.5,
    backgroundColor: RED_ACCENT,
  },
  targetPillsRow: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pillsAboveLine: {
    bottom: DRAG_TRACK_HEIGHT * 0.5 + 3,
  },
  pillsBelowLine: {
    top: DRAG_TRACK_HEIGHT * 0.5 + 3,
  },
  handlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#242424',
    paddingLeft: 10,
    paddingRight: 9,
    paddingVertical: 5,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  gripGrid: {
    gap: 2,
    justifyContent: 'center',
  },
  gripRow: {
    flexDirection: 'row',
    gap: 2,
  },
  gripDot: {
    width: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  handleLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 15,
    color: palette.white,
  },
  clearTargetBtn: {
    paddingLeft: 2,
    paddingVertical: 1,
  },
  clearTargetIcon: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    lineHeight: 14,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  tpPricePill: {
    backgroundColor: GREEN_ACCENT,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
  },
  tpPricePillText: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 12,
    lineHeight: 16,
    color: '#0D0D0E',
    fontVariant: ['tabular-nums'],
  },
  slPricePill: {
    backgroundColor: RED_ACCENT,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
  },
  slPricePillText: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 12,
    lineHeight: 16,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  restoreChipRow: {
    position: 'absolute',
    left: 20,
  },
  restoreTop: {
    top: 6,
  },
  restoreBottom: {
    bottom: 6,
  },
  restoreChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  restoreTpText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 15,
    color: GREEN_ACCENT,
  },
  restoreSlText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 15,
    color: RED_ACCENT,
  },
  loadingBadge: {
    position: 'absolute',
    top: 8,
    right: 16,
  },
  timeAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 28,
    paddingTop: 4,
    paddingBottom: 10,
  },
  timeAxisText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 11,
    lineHeight: 14,
    color: 'rgba(255, 255, 255, 0.40)',
  },
  timeframeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  timeframeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tfPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minWidth: 52,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 100,
  },
  tfPillActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: GREEN_ACCENT,
  },
  tfText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  tfTextActive: {
    color: palette.white,
  },
  chartModeBtn: {
    width: 38,
    height: 34,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartModeIcon: {
    width: 17,
    height: 17,
    opacity: 0.85,
  },
  pressedScale: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
