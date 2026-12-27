import { Ionicons } from '@expo/vector-icons';
import {
  Canvas,
  Circle,
  DashPathEffect,
  Line,
  Path,
  Rect,
  RoundedRect,
} from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppSkeleton } from '@/design/components/AppSkeleton';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { CandleData, ChartMode } from '@/features/token-details/domain/tokenTypes';
import { priceToY, yToPrice } from '../domain/autoCloseMath';
import {
  barIndexToX,
  buildPriceAxisTicks,
  buildTimeAxisTicks,
  clampChartViewport,
  computePerpChartDomain,
  computePinchZoomViewport,
  computeRangeMeasurement,
  DEFAULT_FUTURE_MARGIN_BARS,
  DEFAULT_VISIBLE_BARS,
  formatCandleCloseCountdown,
  formatPerpAxisPrice,
  formatPerpCrosshairTimestamp,
  resolveOptimalTickCount,
  xToBarIndex,
} from '../domain/perpChartFormatters';
import { PERP_TIMEFRAMES, type PerpTimeframe } from '../domain/perpTypes';

const CANDLE_STICK_ICON = require('@/assets/token-details-screen/candle-stick.svg');

const LINE_CHART_ICON = require('@/assets/token-details-screen/line-chart.svg');

const MT5_BULL_COLOR = '#26A69A';

const MT5_BEAR_COLOR = '#EF5350';

const MT5_SURFACE_BG = '#131417';

const MT5_SYMBOL_BLUE = '#4DA3FF';

const X_AXIS_HEIGHT = 26;

const RIGHT_AXIS_WIDTH = 72;

const LEFT_INSET = 4;

const TOP_INSET = 14;

const BOTTOM_INSET = 14;

const MIN_CANVAS_HEIGHT = 280;

const BID_BADGE_HEIGHT = 32;

const ASK_BADGE_HEIGHT = 18;

type ChartInteractionTool = 'pan' | 'crosshair' | 'measure';

type PlotPoint = {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly price: number;
};

type RenderedCandle = {
  readonly index: number;
  readonly x: number;
  readonly highY: number;
  readonly lowY: number;
  readonly bodyY: number;
  readonly bodyHeight: number;
  readonly bodyWidth: number;
  readonly closeY: number;
  readonly isUp: boolean;
  readonly color: string;
  readonly candle: CandleData;
};

type CursorCoord = {
  readonly x: number;
  readonly y: number;
  readonly barIndex: number;
  readonly price: number;
};

export interface PerpTradingChartProps {
  readonly symbol: string;
  readonly marketName: string;
  readonly prices: readonly number[];
  readonly candles: readonly CandleData[];
  readonly timestamps: readonly number[];
  readonly livePrice: number;
  readonly bestBid?: number | null;
  readonly bestAsk?: number | null;
  readonly isPositive: boolean;
  readonly isLoading: boolean;
  readonly timeframe: PerpTimeframe;
  readonly onSelectTimeframe: (timeframe: PerpTimeframe) => void;
  readonly chartMode: ChartMode;
  readonly onToggleChartMode: (mode: ChartMode) => void;
  readonly onScrub?: (price: number) => void;
  readonly onScrubEnd?: () => void;
}

function buildSmoothSplinePath(points: readonly PlotPoint[]): string {
  if (points.length < 2) {
    return '';
  }

  const first = points[0];

  if (first === undefined) {
    return '';
  }

  let d = `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;

  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i === 0 ? i : i - 1] ?? first;
    const p1 = points[i] ?? first;
    const p2 = points[i + 1] ?? p1;
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1] ?? p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const segMinY = Math.min(p1.y, p2.y);
    const segMaxY = Math.max(p1.y, p2.y);
    const cp1y = Math.min(segMaxY, Math.max(segMinY, p1.y + (p2.y - p0.y) / 6));
    const cp2y = Math.min(segMaxY, Math.max(segMinY, p2.y - (p3.y - p1.y) / 6));

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  return d;
}

export const PerpTradingChart = memo(function PerpTradingChart({
  symbol,
  marketName,
  prices,
  candles,
  timestamps,
  livePrice,
  bestBid,
  bestAsk,
  isPositive,
  isLoading,
  timeframe,
  onSelectTimeframe,
  chartMode,
  onToggleChartMode,
  onScrub,
  onScrubEnd,
}: PerpTradingChartProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const fallbackSurfaceHeight = Math.max(340, Math.round(windowHeight * 0.56));

  const [surfaceSize, setSurfaceSize] = useState({
    width: windowWidth,
    height: fallbackSurfaceHeight,
  });

  const [visibleCount, setVisibleCount] = useState(DEFAULT_VISIBLE_BARS);
  const [rightOffsetBars, setRightOffsetBars] = useState(DEFAULT_FUTURE_MARGIN_BARS);
  const [yZoomScale, setYZoomScale] = useState(1);
  const [toolMode, setToolMode] = useState<ChartInteractionTool>('pan');
  const [crosshairCursor, setCrosshairCursor] = useState<CursorCoord | null>(null);
  const [measureAnchor, setMeasureAnchor] = useState<CursorCoord | null>(null);
  const [measureTarget, setMeasureTarget] = useState<CursorCoord | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const visibleCountSV = useSharedValue(DEFAULT_VISIBLE_BARS);
  const rightOffsetSV = useSharedValue(DEFAULT_FUTURE_MARGIN_BARS);
  const panStartOffsetSV = useSharedValue(DEFAULT_FUTURE_MARGIN_BARS);
  const pinchStartVisibleSV = useSharedValue(DEFAULT_VISIBLE_BARS);
  const pinchStartOffsetSV = useSharedValue(DEFAULT_FUTURE_MARGIN_BARS);
  const pinchFocalXSV = useSharedValue(0);
  const isPinchingSV = useSharedValue(false);
  const toolModeSV = useSharedValue<number>(0);

  const yDragStartScaleRef = useRef(1);
  const lastYAxisTapMsRef = useRef(0);

  useEffect(() => {
    visibleCountSV.value = visibleCount;
  }, [visibleCount, visibleCountSV]);

  useEffect(() => {
    rightOffsetSV.value = rightOffsetBars;
  }, [rightOffsetBars, rightOffsetSV]);

  useEffect(() => {
    toolModeSV.value = toolMode === 'pan' ? 0 : toolMode === 'crosshair' ? 1 : 2;
  }, [toolMode, toolModeSV]);

  // Reset viewport cleanly when switching markets or timeframes.
  useEffect(() => {
    setVisibleCount(DEFAULT_VISIBLE_BARS);
    setRightOffsetBars(DEFAULT_FUTURE_MARGIN_BARS);
    setYZoomScale(1);
    setCrosshairCursor(null);
    setMeasureAnchor(null);
    setMeasureTarget(null);
    onScrubEnd?.();
  }, [symbol, timeframe, onScrubEnd]);

  useEffect(() => {
    setNowMs(Date.now());

    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);

    return () => clearInterval(timer);
  }, [timeframe]);

  const handleSurfaceLayout = useCallback((event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;

    if (w > 0 && h > 0) {
      setSurfaceSize((prev) => {
        if (Math.abs(prev.width - w) < 1 && Math.abs(prev.height - h) < 1) {
          return prev;
        }

        return { width: w, height: h };
      });
    }
  }, []);

  const canvasHeight = Math.max(MIN_CANVAS_HEIGHT, surfaceSize.height - X_AXIS_HEIGHT);
  const plotHeight = Math.max(180, canvasHeight - TOP_INSET - BOTTOM_INSET);
  const canvasWidth = Math.max(180, surfaceSize.width - RIGHT_AXIS_WIDTH);
  const plotWidth = Math.max(140, canvasWidth - LEFT_INSET);

  const totalBars = chartMode === 'candles' ? candles.length : prices.length;

  const viewport = useMemo(
    () =>
      clampChartViewport({
        totalBars,
        visibleCount,
        rightOffsetBars,
      }),
    [totalBars, visibleCount, rightOffsetBars],
  );

  const resolvedBid =
    bestBid !== undefined && bestBid !== null && bestBid > 0 ? bestBid : livePrice;

  const resolvedAsk =
    bestAsk !== undefined && bestAsk !== null && bestAsk > 0 ? bestAsk : null;

  const domain = useMemo(
    () =>
      computePerpChartDomain({
        candles,
        prices,
        livePrice: resolvedBid,
        startIndex: viewport.startIndex,
        endIndex: viewport.endIndex,
        includeLivePrice: viewport.isAtLiveEdge,
        liveBid: viewport.isAtLiveEdge ? resolvedBid : null,
        liveAsk: viewport.isAtLiveEdge ? resolvedAsk : null,
        yZoomScale,
      }),
    [
      candles,
      prices,
      resolvedBid,
      resolvedAsk,
      viewport.startIndex,
      viewport.endIndex,
      viewport.isAtLiveEdge,
      yZoomScale,
    ],
  );

  const domainSpan = Math.max(1e-8, domain.max - domain.min);
  const tickCount = useMemo(() => resolveOptimalTickCount(canvasHeight), [canvasHeight]);

  const priceTicks = useMemo(() => {
    const rawTicks = buildPriceAxisTicks(domain, tickCount);

    return rawTicks.map((price) => ({
      price,
      y: priceToY(price, domain, plotHeight, TOP_INSET),
      label: formatPerpAxisPrice(price, domainSpan),
    }));
  }, [domain, domainSpan, tickCount, plotHeight]);

  const timeTicks = useMemo(
    () =>
      buildTimeAxisTicks({
        timestamps,
        pointCount: totalBars,
        plotWidth,
        leftInset: LEFT_INSET,
        timeframe,
        viewport,
      }),
    [timestamps, totalBars, plotWidth, timeframe, viewport],
  );

  const renderedCandles = useMemo<RenderedCandle[]>(() => {
    if (chartMode !== 'candles' || candles.length === 0 || plotWidth <= 0) {
      return [];
    }

    const slotWidth = plotWidth / Math.max(viewport.visibleCount, 1);
    const bodyWidth = Math.max(2, Math.min(18, slotWidth * 0.68));
    const list: RenderedCandle[] = [];

    for (let idx = viewport.startIndex; idx <= viewport.endIndex; idx += 1) {
      const candle = candles[idx];

      if (candle === undefined) {
        continue;
      }

      const x = barIndexToX(idx, viewport, plotWidth, LEFT_INSET);

      if (x < -bodyWidth || x > canvasWidth + bodyWidth) {
        continue;
      }

      const openY = priceToY(candle.open, domain, plotHeight, TOP_INSET);
      const closeY = priceToY(candle.close, domain, plotHeight, TOP_INSET);
      const highY = priceToY(candle.high, domain, plotHeight, TOP_INSET);
      const lowY = priceToY(candle.low, domain, plotHeight, TOP_INSET);
      const isUp = candle.close >= candle.open;
      const bodyTop = Math.min(openY, closeY);
      const bodyHeight = Math.max(1.6, Math.abs(closeY - openY));

      list.push({
        index: idx,
        x,
        highY,
        lowY,
        bodyY: bodyTop,
        bodyHeight,
        bodyWidth,
        closeY,
        isUp,
        color: isUp ? MT5_BULL_COLOR : MT5_BEAR_COLOR,
        candle,
      });
    }

    return list;
  }, [chartMode, candles, viewport, plotWidth, canvasWidth, domain, plotHeight]);

  const lineGeometry = useMemo<{
    readonly points: PlotPoint[];
    readonly path: string;
    readonly tip: PlotPoint | null;
  }>(() => {
    if (chartMode !== 'line' || prices.length < 2 || plotWidth <= 0) {
      return { points: [], path: '', tip: null };
    }

    const pts: PlotPoint[] = [];

    for (let idx = viewport.startIndex; idx <= viewport.endIndex; idx += 1) {
      const price = prices[idx];

      if (price === undefined) {
        continue;
      }

      pts.push({
        index: idx,
        x: barIndexToX(idx, viewport, plotWidth, LEFT_INSET),
        y: priceToY(price, domain, plotHeight, TOP_INSET),
        price,
      });
    }

    const lastOverallIdx = prices.length - 1;
    const lastPrice = prices[lastOverallIdx];

    const tip =
      lastPrice !== undefined && viewport.endIndex >= lastOverallIdx
        ? {
            index: lastOverallIdx,
            x: barIndexToX(lastOverallIdx, viewport, plotWidth, LEFT_INSET),
            y: priceToY(lastPrice, domain, plotHeight, TOP_INSET),
            price: lastPrice,
          }
        : null;

    return {
      points: pts,
      path: buildSmoothSplinePath(pts),
      tip,
    };
  }, [chartMode, prices, viewport, plotWidth, domain, plotHeight]);

  const buildCursorAt = useCallback(
    (rawX: number, rawY: number): CursorCoord => {
      const clampedX = Math.max(LEFT_INSET, Math.min(canvasWidth - 2, rawX));
      const clampedY = Math.max(TOP_INSET, Math.min(canvasHeight - BOTTOM_INSET, rawY));
      const barIndex = xToBarIndex(clampedX, viewport, plotWidth, LEFT_INSET, totalBars);

      const snappedX =
        totalBars > 0 ? barIndexToX(barIndex, viewport, plotWidth, LEFT_INSET) : clampedX;

      const freePrice = yToPrice(clampedY, domain, plotHeight, TOP_INSET);

      return {
        x: Math.max(LEFT_INSET, Math.min(canvasWidth - 2, snappedX)),
        y: clampedY,
        barIndex,
        price: freePrice,
      };
    },
    [canvasWidth, canvasHeight, viewport, plotWidth, totalBars, domain, plotHeight],
  );

  const applyHorizontalPan = useCallback(
    (baseRightOffset: number, translationX: number) => {
      if (plotWidth <= 0 || totalBars <= 0) {
        return;
      }

      const slotWidth = plotWidth / Math.max(1, visibleCount);
      const deltaBars = translationX / Math.max(1, slotWidth);

      const clamped = clampChartViewport({
        totalBars,
        visibleCount,
        rightOffsetBars: baseRightOffset - deltaBars,
      });

      setRightOffsetBars(clamped.rightOffsetBars);
    },
    [plotWidth, totalBars, visibleCount],
  );

  const applyPinchZoom = useCallback(
    (baseVis: number, baseOff: number, scale: number, focalX: number) => {
      if (plotWidth <= 0 || totalBars <= 0) {
        return;
      }

      const focalRatioX = Math.min(1, Math.max(0, (focalX - LEFT_INSET) / plotWidth));

      const nextVp = computePinchZoomViewport({
        totalBars,
        baseVisibleCount: baseVis,
        baseRightOffsetBars: baseOff,
        pinchScale: scale,
        focalRatioX,
      });

      setVisibleCount(nextVp.visibleCount);
      setRightOffsetBars(nextVp.rightOffsetBars);
    },
    [plotWidth, totalBars],
  );

  const handleCursorBegin = useCallback(
    (modeCode: number, x: number, y: number) => {
      const coord = buildCursorAt(x, y);

      if (modeCode === 2) {
        setMeasureAnchor(coord);
        setMeasureTarget(coord);
        setCrosshairCursor(null);
        onScrub?.(coord.price);

        return;
      }

      setCrosshairCursor(coord);
      const barCandle = candles[coord.barIndex];
      const barPrice = barCandle?.close ?? prices[coord.barIndex] ?? coord.price;

      onScrub?.(barPrice);
    },
    [buildCursorAt, candles, prices, onScrub],
  );

  const handleCursorMove = useCallback(
    (modeCode: number, x: number, y: number) => {
      const coord = buildCursorAt(x, y);

      if (modeCode === 2) {
        setMeasureTarget(coord);
        onScrub?.(coord.price);

        return;
      }

      setCrosshairCursor(coord);
      const barCandle = candles[coord.barIndex];
      const barPrice = barCandle?.close ?? prices[coord.barIndex] ?? coord.price;

      onScrub?.(barPrice);
    },
    [buildCursorAt, candles, prices, onScrub],
  );

  const handleLongPressCrosshair = useCallback(
    (x: number, y: number) => {
      setToolMode('crosshair');
      const coord = buildCursorAt(x, y);

      setCrosshairCursor(coord);
      const barCandle = candles[coord.barIndex];

      onScrub?.(barCandle?.close ?? coord.price);
    },
    [buildCursorAt, candles, onScrub],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(2)
        .maxPointers(1)
        .onStart((evt) => {
          'worklet';

          if (isPinchingSV.value) {
            return;
          }

          if (toolModeSV.value === 0) {
            panStartOffsetSV.value = rightOffsetSV.value;
          } else {
            scheduleOnRN(handleCursorBegin, toolModeSV.value, evt.x, evt.y);
          }
        })
        .onUpdate((evt) => {
          'worklet';

          if (isPinchingSV.value) {
            return;
          }

          if (toolModeSV.value === 0) {
            scheduleOnRN(applyHorizontalPan, panStartOffsetSV.value, evt.translationX);
          } else {
            scheduleOnRN(handleCursorMove, toolModeSV.value, evt.x, evt.y);
          }
        }),
    [
      isPinchingSV,
      toolModeSV,
      panStartOffsetSV,
      rightOffsetSV,
      handleCursorBegin,
      handleCursorMove,
      applyHorizontalPan,
    ],
  );

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onStart((evt) => {
          'worklet';
          isPinchingSV.value = true;
          pinchStartVisibleSV.value = visibleCountSV.value;
          pinchStartOffsetSV.value = rightOffsetSV.value;
          pinchFocalXSV.value = evt.focalX;
        })
        .onUpdate((evt) => {
          'worklet';

          if (!isPinchingSV.value) {
            return;
          }

          scheduleOnRN(
            applyPinchZoom,
            pinchStartVisibleSV.value,
            pinchStartOffsetSV.value,
            evt.scale,
            pinchFocalXSV.value,
          );
        })
        .onFinalize(() => {
          'worklet';
          isPinchingSV.value = false;
          panStartOffsetSV.value = rightOffsetSV.value;
        }),
    [
      isPinchingSV,
      pinchStartVisibleSV,
      pinchStartOffsetSV,
      pinchFocalXSV,
      visibleCountSV,
      rightOffsetSV,
      panStartOffsetSV,
      applyPinchZoom,
    ],
  );

  const longPressGesture = useMemo(
    () =>
      Gesture.LongPress()
        .minDuration(380)
        .onStart((evt) => {
          'worklet';

          if (!isPinchingSV.value && toolModeSV.value === 0) {
            scheduleOnRN(handleLongPressCrosshair, evt.x, evt.y);
          }
        }),
    [isPinchingSV, toolModeSV, handleLongPressCrosshair],
  );

  const composedGesture = useMemo(
    () => Gesture.Simultaneous(pinchGesture, panGesture, longPressGesture),
    [pinchGesture, panGesture, longPressGesture],
  );

  // Right Y-axis vertical drag to stretch/compress price scale, double-tap to auto-fit.
  const yAxisPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          const now = Date.now();

          if (now - lastYAxisTapMsRef.current < 320) {
            setYZoomScale(1);
          }

          lastYAxisTapMsRef.current = now;
          yDragStartScaleRef.current = yZoomScale;
        },
        onPanResponderMove: (_, gesture) => {
          if (Math.abs(gesture.dy) < 3) {
            return;
          }

          const factor = Math.exp(gesture.dy / 180);
          const next = Math.min(3.5, Math.max(0.35, yDragStartScaleRef.current * factor));

          setYZoomScale(next);
        },
      }),
    [yZoomScale],
  );

  const toggleTool = useCallback(
    (target: 'crosshair' | 'measure') => {
      setToolMode((prev) => {
        const next: ChartInteractionTool = prev === target ? 'pan' : target;

        if (next === 'pan') {
          setCrosshairCursor(null);
          setMeasureAnchor(null);
          setMeasureTarget(null);
          onScrubEnd?.();
        } else if (next === 'crosshair') {
          setMeasureAnchor(null);
          setMeasureTarget(null);
        } else {
          setCrosshairCursor(null);
        }

        return next;
      });
    },
    [onScrubEnd],
  );

  const jumpToLive = useCallback(() => {
    setRightOffsetBars(DEFAULT_FUTURE_MARGIN_BARS);
    setYZoomScale(1);
  }, []);

  const bidY =
    resolvedBid > 0 ? priceToY(resolvedBid, domain, plotHeight, TOP_INSET) : null;

  const askY =
    resolvedAsk !== null && resolvedAsk > 0
      ? priceToY(resolvedAsk, domain, plotHeight, TOP_INSET)
      : null;

  const bidBadgeTop =
    bidY !== null
      ? Math.max(2, Math.min(canvasHeight - BID_BADGE_HEIGHT - 2, bidY - BID_BADGE_HEIGHT * 0.5))
      : 0;

  const rawAskBadgeTop =
    askY !== null
      ? Math.max(2, Math.min(canvasHeight - ASK_BADGE_HEIGHT - 2, askY - ASK_BADGE_HEIGHT * 0.5))
      : 0;

  // Stack Ask tag cleanly right above Bid+Timer tag when spread is tight (MT5 Screenshot 2).
  const askBadgeTop =
    askY !== null && bidY !== null && rawAskBadgeTop + ASK_BADGE_HEIGHT > bidBadgeTop - 1
      ? Math.max(1, bidBadgeTop - ASK_BADGE_HEIGHT - 1)
      : rawAskBadgeTop;

  const countdownLabel = formatCandleCloseCountdown(nowMs, timeframe);

  const activeInspectBarIndex =
    crosshairCursor?.barIndex ??
    measureTarget?.barIndex ??
    (candles.length > 0 ? candles.length - 1 : null);

  const inspectedCandle =
    activeInspectBarIndex !== null ? candles[activeInspectBarIndex] : undefined;

  const rangeMeasurement = useMemo(() => {
    if (measureAnchor === null || measureTarget === null) {
      return null;
    }

    return computeRangeMeasurement({
      startPrice: measureAnchor.price,
      endPrice: measureTarget.price,
      startBarIndex: measureAnchor.barIndex,
      endBarIndex: measureTarget.barIndex,
      timeframe,
    });
  }, [measureAnchor, measureTarget, timeframe]);

  const crosshairTimeLabel =
    crosshairCursor !== null && timestamps[crosshairCursor.barIndex] !== undefined
      ? formatPerpCrosshairTimestamp(timestamps[crosshairCursor.barIndex])
      : null;

  const measureAnchorTimeLabel =
    measureAnchor !== null && timestamps[measureAnchor.barIndex] !== undefined
      ? formatPerpCrosshairTimestamp(timestamps[measureAnchor.barIndex])
      : null;

  const measureTargetTimeLabel =
    measureTarget !== null && timestamps[measureTarget.barIndex] !== undefined
      ? formatPerpCrosshairTimestamp(timestamps[measureTarget.barIndex])
      : null;

  const lineColor = isPositive ? MT5_BULL_COLOR : MT5_BEAR_COLOR;

  return (
    <View style={styles.container}>
      {/* MT5-Style Top Chart Control Bar */}
      <View style={styles.toolbarRow}>
        <View style={styles.timeframeGroup}>
          {PERP_TIMEFRAMES.map((tf) => {
            const active = tf === timeframe;

            return (
              <Pressable
                key={tf}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                hitSlop={6}
                onPress={() => onSelectTimeframe(tf)}
                style={({ pressed }) => [
                  styles.tfButton,
                  active && styles.tfButtonActive,
                  pressed && styles.scalePressed,
                ]}
              >
                <AppText style={[styles.tfLabel, active && styles.tfLabelActive]}>
                  {tf.toUpperCase()}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.toolsOuter}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Crosshair cursor"
            accessibilityState={{ selected: toolMode === 'crosshair' }}
            hitSlop={6}
            onPress={() => toggleTool('crosshair')}
            style={({ pressed }) => [
              styles.toolChip,
              toolMode === 'crosshair' && styles.toolChipActive,
              pressed && styles.scalePressed,
            ]}
          >
            <Ionicons
              name="add"
              size={16}
              color={toolMode === 'crosshair' ? MT5_SYMBOL_BLUE : 'rgba(255,255,255,0.62)'}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Measure price and bar range"
            accessibilityState={{ selected: toolMode === 'measure' }}
            hitSlop={6}
            onPress={() => toggleTool('measure')}
            style={({ pressed }) => [
              styles.toolChip,
              toolMode === 'measure' && styles.toolChipActive,
              pressed && styles.scalePressed,
            ]}
          >
            <Ionicons
              name="resize-outline"
              size={15}
              color={toolMode === 'measure' ? MT5_SYMBOL_BLUE : 'rgba(255,255,255,0.62)'}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              chartMode === 'candles' ? 'Switch to line chart' : 'Switch to candlestick chart'
            }
            hitSlop={6}
            onPress={() => onToggleChartMode(chartMode === 'candles' ? 'line' : 'candles')}
            style={({ pressed }) => [styles.toolChip, pressed && styles.scalePressed]}
          >
            <Image
              source={chartMode === 'candles' ? CANDLE_STICK_ICON : LINE_CHART_ICON}
              style={styles.modeIcon}
              contentFit="contain"
            />
          </Pressable>
        </View>
      </View>

      {/* Full-Viewport MT5 Dark Trading Surface */}
      <View style={styles.chartSurface} onLayout={handleSurfaceLayout}>
        {isLoading ? (
          <View style={styles.skeletonBox}>
            <AppSkeleton
              isLoading
              layout={[
                {
                  key: 'perp-mt5-chart-skeleton',
                  width: Math.max(200, surfaceSize.width - 24),
                  height: Math.max(220, canvasHeight - 20),
                  borderRadius: 12,
                },
              ]}
            />
          </View>
        ) : (
          <>
            <View style={[styles.plotRow, { height: canvasHeight }]}>
              <GestureDetector gesture={composedGesture}>
                <View style={[styles.canvasBox, { width: canvasWidth, height: canvasHeight }]}>
                  <Canvas style={styles.canvas} pointerEvents="none">
                    {/* Dense MT5 Dashed Horizontal Price Grid */}
                    {priceTicks.map((tick, idx) => (
                      <Line
                        key={`hgrid-${idx}`}
                        p1={{ x: 0, y: tick.y }}
                        p2={{ x: canvasWidth, y: tick.y }}
                        color="rgba(255, 255, 255, 0.065)"
                        strokeWidth={1}
                      >
                        <DashPathEffect intervals={[3, 3]} />
                      </Line>
                    ))}

                    {/* MT5 Dashed Vertical Time Grid */}
                    {timeTicks.map((tick, idx) => (
                      <Line
                        key={`vgrid-${tick.index}-${idx}`}
                        p1={{ x: tick.x, y: 0 }}
                        p2={{ x: tick.x, y: canvasHeight }}
                        color="rgba(255, 255, 255, 0.055)"
                        strokeWidth={1}
                      >
                        <DashPathEffect intervals={[3, 3]} />
                      </Line>
                    ))}

                    {/* Range Ruler Shaded Region (MT5 Screenshot 3) */}
                    {measureAnchor && measureTarget ? (
                      <>
                        <Rect
                          x={Math.min(measureAnchor.x, measureTarget.x)}
                          y={Math.min(measureAnchor.y, measureTarget.y)}
                          width={Math.max(1, Math.abs(measureTarget.x - measureAnchor.x))}
                          height={Math.max(1, Math.abs(measureTarget.y - measureAnchor.y))}
                          color={
                            measureTarget.price >= measureAnchor.price
                              ? 'rgba(38, 166, 154, 0.16)'
                              : 'rgba(239, 83, 80, 0.16)'
                          }
                        />
                        <Line
                          p1={{ x: 0, y: measureAnchor.y }}
                          p2={{ x: canvasWidth, y: measureAnchor.y }}
                          color="rgba(255, 255, 255, 0.45)"
                          strokeWidth={1}
                        >
                          <DashPathEffect intervals={[4, 3]} />
                        </Line>
                        <Line
                          p1={{ x: 0, y: measureTarget.y }}
                          p2={{ x: canvasWidth, y: measureTarget.y }}
                          color="rgba(255, 255, 255, 0.55)"
                          strokeWidth={1}
                        >
                          <DashPathEffect intervals={[4, 3]} />
                        </Line>
                        <Line
                          p1={{ x: measureAnchor.x, y: 0 }}
                          p2={{ x: measureAnchor.x, y: canvasHeight }}
                          color="rgba(255, 255, 255, 0.42)"
                          strokeWidth={1}
                        >
                          <DashPathEffect intervals={[4, 3]} />
                        </Line>
                        <Line
                          p1={{ x: measureTarget.x, y: 0 }}
                          p2={{ x: measureTarget.x, y: canvasHeight }}
                          color="rgba(255, 255, 255, 0.55)"
                          strokeWidth={1}
                        >
                          <DashPathEffect intervals={[4, 3]} />
                        </Line>
                      </>
                    ) : null}

                    {/* MT5 Candlesticks OR Spline Line */}
                    {chartMode === 'candles' && renderedCandles.length > 0 ? (
                      <>
                        {renderedCandles.map((item) => (
                          <Line
                            key={`wick-${item.index}`}
                            p1={{ x: item.x, y: item.highY }}
                            p2={{ x: item.x, y: item.lowY }}
                            color={item.color}
                            strokeWidth={1.15}
                          />
                        ))}

                        {renderedCandles.map((item) => (
                          <RoundedRect
                            key={`body-${item.index}`}
                            x={item.x - item.bodyWidth * 0.5}
                            y={item.bodyY}
                            width={item.bodyWidth}
                            height={item.bodyHeight}
                            r={0.6}
                            color={item.color}
                          />
                        ))}
                      </>
                    ) : lineGeometry.path.length > 0 ? (
                      <>
                        <Path
                          path={lineGeometry.path}
                          color={lineColor}
                          style="stroke"
                          strokeWidth={2.2}
                          strokeCap="round"
                          strokeJoin="round"
                        />
                        {lineGeometry.tip ? (
                          <>
                            <Circle
                              cx={lineGeometry.tip.x}
                              cy={lineGeometry.tip.y}
                              r={6.5}
                              color={lineColor}
                              opacity={0.25}
                            />
                            <Circle
                              cx={lineGeometry.tip.x}
                              cy={lineGeometry.tip.y}
                              r={3.4}
                              color={lineColor}
                            />
                          </>
                        ) : null}
                      </>
                    ) : null}

                    {/* Live Ask Horizontal Line (MT5 Coral Red) */}
                    {askY !== null && askY >= 0 && askY <= canvasHeight ? (
                      <Line
                        p1={{ x: 0, y: askY }}
                        p2={{ x: canvasWidth, y: askY }}
                        color={MT5_BEAR_COLOR}
                        strokeWidth={1}
                        opacity={0.85}
                      />
                    ) : null}

                    {/* Live Bid / Mark Horizontal Line (MT5 Teal Green) */}
                    {bidY !== null && bidY >= 0 && bidY <= canvasHeight ? (
                      <Line
                        p1={{ x: 0, y: bidY }}
                        p2={{ x: canvasWidth, y: bidY }}
                        color={MT5_BULL_COLOR}
                        strokeWidth={1}
                        opacity={0.92}
                      />
                    ) : null}

                    {/* Crosshair Cursor Lines */}
                    {crosshairCursor ? (
                      <>
                        <Line
                          p1={{ x: crosshairCursor.x, y: 0 }}
                          p2={{ x: crosshairCursor.x, y: canvasHeight }}
                          color="rgba(255, 255, 255, 0.52)"
                          strokeWidth={1}
                        >
                          <DashPathEffect intervals={[4, 3]} />
                        </Line>
                        <Line
                          p1={{ x: 0, y: crosshairCursor.y }}
                          p2={{ x: canvasWidth, y: crosshairCursor.y }}
                          color="rgba(255, 255, 255, 0.52)"
                          strokeWidth={1}
                        >
                          <DashPathEffect intervals={[4, 3]} />
                        </Line>
                        <Circle
                          cx={crosshairCursor.x}
                          cy={crosshairCursor.y}
                          r={3.5}
                          color={MT5_SYMBOL_BLUE}
                        />
                      </>
                    ) : null}
                  </Canvas>

                  {/* Top-Left MT5 Symbol + Timeframe + OHLC Watermark */}
                  <View pointerEvents="none" style={styles.mt5Watermark}>
                    <View style={styles.watermarkTitleRow}>
                      <AppText style={styles.watermarkSymbol}>{symbol}</AppText>
                      <AppText style={styles.watermarkTf}> · {timeframe.toUpperCase()}</AppText>
                      {toolMode !== 'pan' ? (
                        <View style={styles.activeModeBadge}>
                          <AppText style={styles.activeModeBadgeText}>
                            {toolMode === 'crosshair' ? 'CROSSHAIR' : 'MEASURE'}
                          </AppText>
                        </View>
                      ) : null}
                    </View>

                    <AppText numberOfLines={1} style={styles.watermarkSubtitle}>
                      {marketName}
                    </AppText>

                    {inspectedCandle ? (
                      <View style={styles.ohlcInlineRow}>
                        <AppText style={styles.ohlcItem}>
                          O {formatPerpAxisPrice(inspectedCandle.open, domainSpan)}
                        </AppText>
                        <AppText style={styles.ohlcItem}>
                          H {formatPerpAxisPrice(inspectedCandle.high, domainSpan)}
                        </AppText>
                        <AppText style={styles.ohlcItem}>
                          L {formatPerpAxisPrice(inspectedCandle.low, domainSpan)}
                        </AppText>
                        <AppText
                          style={[
                            styles.ohlcItem,
                            {
                              color:
                                inspectedCandle.close >= inspectedCandle.open
                                  ? MT5_BULL_COLOR
                                  : MT5_BEAR_COLOR,
                            },
                          ]}
                        >
                          C {formatPerpAxisPrice(inspectedCandle.close, domainSpan)}
                        </AppText>
                      </View>
                    ) : null}
                  </View>

                  {/* Floating Range Measurement Summary Box (MT5 Screenshot 3) */}
                  {rangeMeasurement && measureTarget ? (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.measureCalloutBox,
                        {
                          left: Math.max(8, Math.min(canvasWidth - 182, measureTarget.x - 168)),
                          top: Math.max(58, Math.min(canvasHeight - 54, measureTarget.y + 8)),
                        },
                      ]}
                    >
                      <AppText style={styles.measurePrimaryText}>
                        {rangeMeasurement.isPositive ? '+' : ''}
                        {formatPerpAxisPrice(Math.abs(rangeMeasurement.priceDelta), domainSpan)}
                        {rangeMeasurement.isPositive ? '' : ' '} (
                        {rangeMeasurement.isPositive ? '+' : ''}
                        {rangeMeasurement.percentDelta.toFixed(2)}%)
                      </AppText>
                      <AppText style={styles.measureSecondaryText}>
                        {rangeMeasurement.barCount} bars, {rangeMeasurement.durationLabel}
                      </AppText>
                    </View>
                  ) : null}

                  {/* Jump Back to Live Edge Pill when Panned into History */}
                  {!viewport.isAtLiveEdge ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Jump to latest live candle"
                      hitSlop={8}
                      onPress={jumpToLive}
                      style={({ pressed }) => [
                        styles.jumpLivePill,
                        pressed && styles.scalePressed,
                      ]}
                    >
                      <Ionicons name="play-forward" size={12} color={palette.white} />
                      <AppText style={styles.jumpLiveText}>Live</AppText>
                    </Pressable>
                  ) : null}
                </View>
              </GestureDetector>

              {/* Right Y-Axis Price Scale (Draggable Vertically + Double-Tap Auto-Fit) */}
              <View
                style={[styles.rightAxis, { height: canvasHeight }]}
                {...yAxisPanResponder.panHandlers}
              >
                {priceTicks.map((tick, idx) => {
                  const isAutoVisible = Math.abs(yZoomScale - 1) > 0.04;

                  if (isAutoVisible && tick.y > canvasHeight - 28) {
                    return null;
                  }

                  return (
                    <View
                      key={`ylabel-${idx}`}
                      pointerEvents="none"
                      style={[styles.yTickWrap, { top: Math.max(1, tick.y - 7) }]}
                    >
                      <AppText numberOfLines={1} style={styles.axisLabelText}>
                        {tick.label}
                      </AppText>
                    </View>
                  );
                })}

                {/* Live Ask Right-Axis Tag (MT5 Coral Red) */}
                {resolvedAsk !== null &&
                askY !== null &&
                resolvedAsk > 0 &&
                Math.abs(resolvedAsk - resolvedBid) > 0 ? (
                  <View
                    pointerEvents="none"
                    style={[styles.askAxisBadge, { top: askBadgeTop }]}
                  >
                    <AppText numberOfLines={1} style={styles.liveAxisPriceText}>
                      {formatPerpAxisPrice(resolvedAsk, domainSpan)}
                    </AppText>
                  </View>
                ) : null}

                {/* Live Bid / Mark + Countdown Right-Axis Tag (MT5 Teal Green) */}
                {bidY !== null && resolvedBid > 0 ? (
                  <View
                    pointerEvents="none"
                    style={[styles.bidAxisBadge, { top: bidBadgeTop }]}
                  >
                    <AppText numberOfLines={1} style={styles.liveAxisPriceText}>
                      {formatPerpAxisPrice(resolvedBid, domainSpan)}
                    </AppText>
                    <AppText numberOfLines={1} style={styles.liveAxisTimerText}>
                      {countdownLabel}
                    </AppText>
                  </View>
                ) : null}

                {/* Crosshair Y-Axis Dark Pill */}
                {crosshairCursor ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.cursorPricePill,
                      {
                        top: Math.max(2, Math.min(canvasHeight - 20, crosshairCursor.y - 9)),
                      },
                    ]}
                  >
                    <AppText numberOfLines={1} style={styles.cursorPillText}>
                      {formatPerpAxisPrice(crosshairCursor.price, domainSpan)}
                    </AppText>
                  </View>
                ) : null}

                {/* Range Ruler Dual Y-Axis Dark Pills */}
                {measureAnchor && measureTarget ? (
                  <>
                    <View
                      pointerEvents="none"
                      style={[
                        styles.cursorPricePill,
                        {
                          top: Math.max(2, Math.min(canvasHeight - 20, measureAnchor.y - 9)),
                        },
                      ]}
                    >
                      <AppText numberOfLines={1} style={styles.cursorPillText}>
                        {formatPerpAxisPrice(measureAnchor.price, domainSpan)}
                      </AppText>
                    </View>
                    <View
                      pointerEvents="none"
                      style={[
                        styles.cursorPricePill,
                        {
                          top: Math.max(2, Math.min(canvasHeight - 20, measureTarget.y - 9)),
                        },
                      ]}
                    >
                      <AppText numberOfLines={1} style={styles.cursorPillText}>
                        {formatPerpAxisPrice(measureTarget.price, domainSpan)}
                      </AppText>
                    </View>
                  </>
                ) : null}

                {/* Manual Y-Scale Reset Pill */}
                {Math.abs(yZoomScale - 1) > 0.04 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Reset vertical price scale"
                    hitSlop={6}
                    onPress={() => setYZoomScale(1)}
                    style={styles.autoScaleChip}
                  >
                    <AppText style={styles.autoScaleText}>AUTO</AppText>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Bottom MT5 X-Axis Date/Time Scale */}
            <View style={[styles.xAxisRow, { width: canvasWidth }]} pointerEvents="none">
              {timeTicks.map((tick, idx) => (
                <View
                  key={`xlabel-${tick.index}-${idx}`}
                  style={[
                    styles.xTickWrap,
                    {
                      left: Math.max(2, Math.min(canvasWidth - 96, tick.x - 46)),
                    },
                  ]}
                >
                  <AppText numberOfLines={1} style={styles.axisLabelText}>
                    {tick.label}
                  </AppText>
                </View>
              ))}

              {crosshairCursor && crosshairTimeLabel ? (
                <View
                  style={[
                    styles.cursorTimePill,
                    {
                      left: Math.max(2, Math.min(canvasWidth - 134, crosshairCursor.x - 66)),
                    },
                  ]}
                >
                  <AppText numberOfLines={1} style={styles.cursorPillText}>
                    {crosshairTimeLabel}
                  </AppText>
                </View>
              ) : null}

              {measureAnchor && measureAnchorTimeLabel ? (
                <View
                  style={[
                    styles.cursorTimePill,
                    {
                      left: Math.max(2, Math.min(canvasWidth - 134, measureAnchor.x - 66)),
                    },
                  ]}
                >
                  <AppText numberOfLines={1} style={styles.cursorPillText}>
                    {measureAnchorTimeLabel}
                  </AppText>
                </View>
              ) : null}

              {measureTarget && measureTargetTimeLabel ? (
                <View
                  style={[
                    styles.cursorTimePill,
                    {
                      left: Math.max(2, Math.min(canvasWidth - 134, measureTarget.x - 66)),
                    },
                  ]}
                >
                  <AppText numberOfLines={1} style={styles.cursorPillText}>
                    {measureTargetTimeLabel}
                  </AppText>
                </View>
              ) : null}
            </View>
          </>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 6,
    gap: 6,
  },
  timeframeGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tfButton: {
    minHeight: 30,
    minWidth: 32,
    paddingHorizontal: 6,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tfButtonActive: {
    backgroundColor: 'rgba(77, 163, 255, 0.16)',
  },
  tfLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.48)',
    fontVariant: ['tabular-nums'],
  },
  tfLabelActive: {
    color: MT5_SYMBOL_BLUE,
  },
  // Concentric radius: inner 7 + padding 2 = outer 9 (better-ui Principle #1)
  toolsOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 9,
    padding: 2,
    gap: 2,
  },
  toolChip: {
    width: 30,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolChipActive: {
    backgroundColor: 'rgba(77, 163, 255, 0.18)',
  },
  modeIcon: {
    width: 14,
    height: 14,
    opacity: 0.82,
  },
  scalePressed: {
    transform: [{ scale: 0.96 }],
  },
  chartSurface: {
    flex: 1,
    width: '100%',
    backgroundColor: MT5_SURFACE_BG,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  skeletonBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plotRow: {
    flexDirection: 'row',
    width: '100%',
  },
  canvasBox: {
    position: 'relative',
    overflow: 'hidden',
  },
  canvas: {
    flex: 1,
  },
  mt5Watermark: {
    position: 'absolute',
    top: 6,
    left: 8,
    maxWidth: '86%',
  },
  watermarkTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  watermarkSymbol: {
    fontFamily: Fonts.displayBold,
    fontSize: 13,
    lineHeight: 17,
    color: MT5_SYMBOL_BLUE,
  },
  watermarkTf: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12.5,
    lineHeight: 17,
    color: 'rgba(255, 255, 255, 0.82)',
  },
  activeModeBadge: {
    marginLeft: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(77, 163, 255, 0.18)',
  },
  activeModeBadgeText: {
    fontFamily: Fonts.displayBold,
    fontSize: 9,
    color: MT5_SYMBOL_BLUE,
    letterSpacing: 0.4,
  },
  watermarkSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    lineHeight: 14,
    color: 'rgba(255, 255, 255, 0.48)',
  },
  ohlcInlineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 2,
  },
  ohlcItem: {
    fontFamily: Fonts.regular,
    fontSize: 10.5,
    lineHeight: 14,
    color: 'rgba(255, 255, 255, 0.72)',
    fontVariant: ['tabular-nums'],
  },
  measureCalloutBox: {
    position: 'absolute',
    backgroundColor: 'rgba(36, 39, 46, 0.96)',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  measurePrimaryText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 11,
    lineHeight: 15,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  measureSecondaryText: {
    fontFamily: Fonts.regular,
    fontSize: 10.5,
    lineHeight: 14,
    color: 'rgba(255, 255, 255, 0.74)',
    fontVariant: ['tabular-nums'],
  },
  jumpLivePill: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(36, 40, 48, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  jumpLiveText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 11,
    color: palette.white,
  },
  rightAxis: {
    width: RIGHT_AXIS_WIDTH,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255, 255, 255, 0.09)',
    position: 'relative',
  },
  yTickWrap: {
    position: 'absolute',
    left: 5,
    right: 2,
  },
  axisLabelText: {
    fontFamily: Fonts.regular,
    fontSize: 10.5,
    lineHeight: 13,
    color: 'rgba(255, 255, 255, 0.56)',
    fontVariant: ['tabular-nums'],
  },
  askAxisBadge: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: ASK_BADGE_HEIGHT,
    backgroundColor: MT5_BEAR_COLOR,
    paddingHorizontal: 5,
    justifyContent: 'center',
  },
  bidAxisBadge: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: BID_BADGE_HEIGHT,
    backgroundColor: MT5_BULL_COLOR,
    paddingHorizontal: 5,
    justifyContent: 'center',
  },
  liveAxisPriceText: {
    fontFamily: Fonts.displayBold,
    fontSize: 10.5,
    lineHeight: 13,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  liveAxisTimerText: {
    fontFamily: Fonts.regular,
    fontSize: 9.5,
    lineHeight: 12,
    color: 'rgba(255, 255, 255, 0.92)',
    fontVariant: ['tabular-nums'],
  },
  cursorPricePill: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 19,
    backgroundColor: '#323640',
    paddingHorizontal: 5,
    justifyContent: 'center',
  },
  cursorPillText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 10.5,
    lineHeight: 13,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  autoScaleChip: {
    position: 'absolute',
    bottom: 6,
    left: 8,
    right: 8,
    height: 20,
    borderRadius: 4,
    backgroundColor: 'rgba(77, 163, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  autoScaleText: {
    fontFamily: Fonts.displayBold,
    fontSize: 9.5,
    color: MT5_SYMBOL_BLUE,
    letterSpacing: 0.4,
  },
  xAxisRow: {
    height: X_AXIS_HEIGHT,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.09)',
    position: 'relative',
  },
  xTickWrap: {
    position: 'absolute',
    top: 5,
    width: 94,
    alignItems: 'center',
  },
  cursorTimePill: {
    position: 'absolute',
    top: 3,
    width: 132,
    height: 20,
    borderRadius: 3,
    backgroundColor: '#323640',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
