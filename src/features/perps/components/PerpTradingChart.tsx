import {
  Canvas,
  Circle,
  DashPathEffect,
  Line,
  Path,
  RoundedRect,
} from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { AppSkeleton } from '@/design/components/AppSkeleton';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { CandleData, ChartMode } from '@/features/token-details/domain/tokenTypes';
import { priceToY } from '../domain/autoCloseMath';
import {
  buildPriceAxisTicks,
  buildTimeAxisTicks,
  computePerpChartDomain,
  formatCandleCloseCountdown,
  formatPerpAxisPrice,
  formatPerpCrosshairTimestamp,
} from '../domain/perpChartFormatters';
import { PERP_TIMEFRAMES, type PerpTimeframe } from '../domain/perpTypes';

const CANDLE_STICK_ICON = require('@/assets/token-details-screen/candle-stick.svg');

const LINE_CHART_ICON = require('@/assets/token-details-screen/line-chart.svg');

const CANVAS_HEIGHT = 340;

const X_AXIS_HEIGHT = 28;

const CHART_TOTAL_HEIGHT = CANVAS_HEIGHT + X_AXIS_HEIGHT;

const RIGHT_AXIS_WIDTH = 68;

const LEFT_INSET = 8;

const RIGHT_PLOT_GAP = 10;

const TOP_INSET = 24;

const BOTTOM_INSET = 18;

const PLOT_HEIGHT = CANVAS_HEIGHT - TOP_INSET - BOTTOM_INSET;

const GRID_TICK_COUNT = 5;

const LIVE_BADGE_HEIGHT = 34;

type PlotPoint = {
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

type ExtremeCallout = {
  readonly x: number;
  readonly y: number;
  readonly label: string;
  readonly alignLeft: boolean;
};

export interface PerpTradingChartProps {
  readonly prices: readonly number[];
  readonly candles: readonly CandleData[];
  readonly timestamps: readonly number[];
  readonly livePrice: number;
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
  prices,
  candles,
  timestamps,
  livePrice,
  isPositive,
  isLoading,
  timeframe,
  onSelectTimeframe,
  chartMode,
  onToggleChartMode,
  onScrub,
  onScrubEnd,
}: PerpTradingChartProps) {
  const { width: windowWidth } = useWindowDimensions();
  const initialContainerWidth = Math.max(280, windowWidth - 24);
  const [containerWidth, setContainerWidth] = useState(initialContainerWidth);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());

    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);

    return () => clearInterval(timer);
  }, [timeframe]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;

    if (nextWidth > 0) {
      setContainerWidth((prev) => (Math.abs(prev - nextWidth) < 1 ? prev : nextWidth));
    }
  }, []);

  const canvasWidth = Math.max(180, containerWidth - RIGHT_AXIS_WIDTH);
  const plotWidth = Math.max(120, canvasWidth - LEFT_INSET - RIGHT_PLOT_GAP);

  const domain = useMemo(
    () =>
      computePerpChartDomain({
        candles,
        prices,
        livePrice,
      }),
    [candles, prices, livePrice],
  );

  const priceTicks = useMemo(() => {
    const rawTicks = buildPriceAxisTicks(domain, GRID_TICK_COUNT);

    return rawTicks.map((price) => ({
      price,
      y: priceToY(price, domain, PLOT_HEIGHT, TOP_INSET),
      label: formatPerpAxisPrice(price),
    }));
  }, [domain]);

  const activeSeriesCount = chartMode === 'candles' ? candles.length : prices.length;

  const timeTicks = useMemo(
    () =>
      buildTimeAxisTicks({
        timestamps,
        pointCount: activeSeriesCount,
        plotWidth,
        leftInset: LEFT_INSET,
        timeframe,
      }),
    [timestamps, activeSeriesCount, plotWidth, timeframe],
  );

  const renderedCandles = useMemo<RenderedCandle[]>(() => {
    if (candles.length === 0 || plotWidth <= 0) {
      return [];
    }

    const count = candles.length;
    const slotWidth = plotWidth / Math.max(count, 1);
    const bodyWidth = Math.max(3, Math.min(11, slotWidth * 0.64));
    const list: RenderedCandle[] = [];

    for (let idx = 0; idx < count; idx += 1) {
      const candle = candles[idx];

      if (candle === undefined) {
        continue;
      }

      const x =
        count === 1 ? LEFT_INSET + plotWidth * 0.5 : LEFT_INSET + (idx / (count - 1)) * plotWidth;

      const openY = priceToY(candle.open, domain, PLOT_HEIGHT, TOP_INSET);
      const closeY = priceToY(candle.close, domain, PLOT_HEIGHT, TOP_INSET);
      const highY = priceToY(candle.high, domain, PLOT_HEIGHT, TOP_INSET);
      const lowY = priceToY(candle.low, domain, PLOT_HEIGHT, TOP_INSET);
      const isUp = candle.close >= candle.open;
      const bodyTop = Math.min(openY, closeY);
      const bodyHeight = Math.max(2, Math.abs(closeY - openY));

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
        color: isUp ? '#27C840' : '#FF4B4B',
        candle,
      });
    }

    return list;
  }, [candles, domain, plotWidth]);

  const extremeCallouts = useMemo<{
    readonly high: ExtremeCallout | null;
    readonly low: ExtremeCallout | null;
  }>(() => {
    if (chartMode !== 'candles' || renderedCandles.length < 4) {
      return { high: null, low: null };
    }

    let highestItem = renderedCandles[0];
    let lowestItem = renderedCandles[0];

    for (const item of renderedCandles) {
      if (highestItem === undefined || item.candle.high > highestItem.candle.high) {
        highestItem = item;
      }

      if (lowestItem === undefined || item.candle.low < lowestItem.candle.low) {
        lowestItem = item;
      }
    }

    if (highestItem === undefined || lowestItem === undefined) {
      return { high: null, low: null };
    }

    const midX = LEFT_INSET + plotWidth * 0.52;

    return {
      high: {
        x: highestItem.x,
        y: highestItem.highY,
        label: formatPerpAxisPrice(highestItem.candle.high),
        alignLeft: highestItem.x > midX,
      },
      low: {
        x: lowestItem.x,
        y: lowestItem.lowY,
        label: formatPerpAxisPrice(lowestItem.candle.low),
        alignLeft: lowestItem.x > midX,
      },
    };
  }, [chartMode, renderedCandles, plotWidth]);

  const lineGeometry = useMemo<{
    readonly points: PlotPoint[];
    readonly path: string;
    readonly tip: PlotPoint | null;
  }>(() => {
    if (prices.length < 2 || plotWidth <= 0) {
      return { points: [], path: '', tip: null };
    }

    const count = prices.length;
    const pts: PlotPoint[] = [];

    for (let idx = 0; idx < count; idx += 1) {
      const price = prices[idx];

      if (price === undefined) {
        continue;
      }

      pts.push({
        x: LEFT_INSET + (idx / (count - 1)) * plotWidth,
        y: priceToY(price, domain, PLOT_HEIGHT, TOP_INSET),
        price,
      });
    }

    return {
      points: pts,
      path: buildSmoothSplinePath(pts),
      tip: pts[pts.length - 1] ?? null,
    };
  }, [prices, domain, plotWidth]);

  const handleTouchX = useCallback(
    (touchX: number) => {
      const clampedX = Math.max(LEFT_INSET, Math.min(LEFT_INSET + plotWidth, touchX));
      const ratio = plotWidth > 0 ? (clampedX - LEFT_INSET) / plotWidth : 0;

      if (chartMode === 'candles' && renderedCandles.length > 0) {
        const idx = Math.min(
          renderedCandles.length - 1,
          Math.max(0, Math.round(ratio * (renderedCandles.length - 1))),
        );

        const target = renderedCandles[idx];

        if (target !== undefined) {
          setActiveIndex(idx);
          onScrub?.(target.candle.close);
        }

        return;
      }

      if (lineGeometry.points.length > 0) {
        const idx = Math.min(
          lineGeometry.points.length - 1,
          Math.max(0, Math.round(ratio * (lineGeometry.points.length - 1))),
        );

        const pt = lineGeometry.points[idx];

        if (pt !== undefined) {
          setActiveIndex(idx);
          onScrub?.(pt.price);
        }
      }
    },
    [chartMode, renderedCandles, lineGeometry.points, plotWidth, onScrub],
  );

  const clearScrub = useCallback(() => {
    setActiveIndex(null);
    onScrubEnd?.();
  }, [onScrubEnd]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 0.7,
        onPanResponderGrant: (evt) => handleTouchX(evt.nativeEvent.locationX),
        onPanResponderMove: (evt) => handleTouchX(evt.nativeEvent.locationX),
        onPanResponderRelease: clearScrub,
        onPanResponderTerminate: clearScrub,
      }),
    [handleTouchX, clearScrub],
  );

  const latestCandleIsUp =
    renderedCandles.length > 0
      ? (renderedCandles[renderedCandles.length - 1]?.isUp ?? isPositive)
      : isPositive;

  const accentColor =
    chartMode === 'candles'
      ? latestCandleIsUp
        ? '#27C840'
        : '#FF4B4B'
      : isPositive
        ? '#27C840'
        : '#FF4B4B';

  const livePriceY =
    livePrice > 0 ? priceToY(livePrice, domain, PLOT_HEIGHT, TOP_INSET) : CANVAS_HEIGHT * 0.5;

  const liveBadgeTop = Math.max(
    4,
    Math.min(CANVAS_HEIGHT - LIVE_BADGE_HEIGHT - 4, livePriceY - LIVE_BADGE_HEIGHT * 0.5),
  );

  const countdownLabel = formatCandleCloseCountdown(nowMs, timeframe);

  const scrubbedCandle =
    chartMode === 'candles' && activeIndex !== null ? renderedCandles[activeIndex] : undefined;

  const scrubbedPoint =
    chartMode === 'line' && activeIndex !== null ? lineGeometry.points[activeIndex] : undefined;

  const scrubCrosshairX = scrubbedCandle?.x ?? scrubbedPoint?.x ?? null;
  const scrubCrosshairY = scrubbedCandle?.closeY ?? scrubbedPoint?.y ?? null;
  const scrubPrice = scrubbedCandle?.candle.close ?? scrubbedPoint?.price ?? null;

  const scrubTimestamp =
    activeIndex !== null && timestamps[activeIndex] !== undefined
      ? formatPerpCrosshairTimestamp(timestamps[activeIndex])
      : null;

  return (
    <View style={styles.wrapper}>
      {/* Compact Chart Toolbar: Timeframes + Candles/Line Switcher */}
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
                <AppText style={[styles.tfLabel, active && styles.tfLabelActive]}>{tf}</AppText>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.modeSwitchOuter}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Candlestick chart"
            accessibilityState={{ selected: chartMode === 'candles' }}
            hitSlop={6}
            onPress={() => onToggleChartMode('candles')}
            style={({ pressed }) => [
              styles.modeSwitchInner,
              chartMode === 'candles' && styles.modeSwitchInnerActive,
              pressed && styles.scalePressed,
            ]}
          >
            <Image
              source={CANDLE_STICK_ICON}
              style={[styles.modeIcon, chartMode === 'candles' && styles.modeIconActive]}
              contentFit="contain"
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Line chart"
            accessibilityState={{ selected: chartMode === 'line' }}
            hitSlop={6}
            onPress={() => onToggleChartMode('line')}
            style={({ pressed }) => [
              styles.modeSwitchInner,
              chartMode === 'line' && styles.modeSwitchInnerActive,
              pressed && styles.scalePressed,
            ]}
          >
            <Image
              source={LINE_CHART_ICON}
              style={[styles.modeIcon, chartMode === 'line' && styles.modeIconActive]}
              contentFit="contain"
            />
          </Pressable>
        </View>
      </View>

      {/* Main 368px Perp Chart Surface */}
      <View style={styles.chartSurface} onLayout={handleLayout}>
        {isLoading ? (
          <View style={styles.skeletonBox}>
            <AppSkeleton
              isLoading
              layout={[
                {
                  key: 'perp-chart-skeleton',
                  width: containerWidth - 16,
                  height: CANVAS_HEIGHT - 24,
                  borderRadius: 14,
                },
              ]}
            />
          </View>
        ) : (
          <>
            <View style={styles.plotRow}>
              {/* Interactive Skia Plot Area */}
              <View
                style={[styles.canvasBox, { width: canvasWidth }]}
                {...panResponder.panHandlers}
              >
                <Canvas style={styles.canvas}>
                  {/* Horizontal Gridlines */}
                  {priceTicks.map((tick, idx) => (
                    <Line
                      key={`hgrid-${idx}`}
                      p1={{ x: 0, y: tick.y }}
                      p2={{ x: canvasWidth, y: tick.y }}
                      color="rgba(255, 255, 255, 0.055)"
                      strokeWidth={1}
                    />
                  ))}

                  {/* Vertical Time Gridlines */}
                  {timeTicks.map((tick) => (
                    <Line
                      key={`vgrid-${tick.index}`}
                      p1={{ x: tick.x, y: 8 }}
                      p2={{ x: tick.x, y: CANVAS_HEIGHT }}
                      color="rgba(255, 255, 255, 0.035)"
                      strokeWidth={1}
                    />
                  ))}

                  {/*Candlesticks OR Smooth Line */}
                  {chartMode === 'candles' && renderedCandles.length > 0 ? (
                    <>
                      {renderedCandles.map((item) => (
                        <Line
                          key={`wick-${item.index}`}
                          p1={{ x: item.x, y: item.highY }}
                          p2={{ x: item.x, y: item.lowY }}
                          color={item.color}
                          strokeWidth={1.3}
                        />
                      ))}

                      {renderedCandles.map((item) => (
                        <RoundedRect
                          key={`body-${item.index}`}
                          x={item.x - item.bodyWidth * 0.5}
                          y={item.bodyY}
                          width={item.bodyWidth}
                          height={item.bodyHeight}
                          r={1.4}
                          color={item.color}
                        />
                      ))}

                      {/* High / Low Tick Pins */}
                      {extremeCallouts.high ? (
                        <Line
                          p1={{ x: extremeCallouts.high.x, y: extremeCallouts.high.y }}
                          p2={{
                            x: extremeCallouts.high.alignLeft
                              ? extremeCallouts.high.x - 16
                              : extremeCallouts.high.x + 16,
                            y: extremeCallouts.high.y,
                          }}
                          color="rgba(255, 255, 255, 0.45)"
                          strokeWidth={1}
                        />
                      ) : null}

                      {extremeCallouts.low ? (
                        <Line
                          p1={{ x: extremeCallouts.low.x, y: extremeCallouts.low.y }}
                          p2={{
                            x: extremeCallouts.low.alignLeft
                              ? extremeCallouts.low.x - 16
                              : extremeCallouts.low.x + 16,
                            y: extremeCallouts.low.y,
                          }}
                          color="rgba(255, 255, 255, 0.45)"
                          strokeWidth={1}
                        />
                      ) : null}
                    </>
                  ) : lineGeometry.path.length > 0 ? (
                    <>
                      <Path
                        path={lineGeometry.path}
                        color={accentColor}
                        style="stroke"
                        strokeWidth={2.4}
                        strokeCap="round"
                        strokeJoin="round"
                      />

                      {lineGeometry.tip && activeIndex === null ? (
                        <>
                          <Circle
                            cx={lineGeometry.tip.x}
                            cy={lineGeometry.tip.y}
                            r={7}
                            color={accentColor}
                            opacity={0.24}
                          />
                          <Circle
                            cx={lineGeometry.tip.x}
                            cy={lineGeometry.tip.y}
                            r={3.6}
                            color={accentColor}
                          />
                        </>
                      ) : null}
                    </>
                  ) : null}

                  {/* Live Dashed Price Line */}
                  {livePrice > 0 ? (
                    <Line
                      p1={{ x: 0, y: livePriceY }}
                      p2={{ x: canvasWidth, y: livePriceY }}
                      color={accentColor}
                      strokeWidth={1}
                      opacity={0.75}
                    >
                      <DashPathEffect intervals={[4, 4]} />
                    </Line>
                  ) : null}

                  {/* Interactive Scrub Crosshair */}
                  {scrubCrosshairX !== null && scrubCrosshairY !== null ? (
                    <>
                      <Line
                        p1={{ x: scrubCrosshairX, y: 0 }}
                        p2={{ x: scrubCrosshairX, y: CANVAS_HEIGHT }}
                        color="rgba(255, 255, 255, 0.36)"
                        strokeWidth={1}
                      >
                        <DashPathEffect intervals={[3, 3]} />
                      </Line>
                      <Line
                        p1={{ x: 0, y: scrubCrosshairY }}
                        p2={{ x: canvasWidth, y: scrubCrosshairY }}
                        color="rgba(255, 255, 255, 0.36)"
                        strokeWidth={1}
                      >
                        <DashPathEffect intervals={[3, 3]} />
                      </Line>
                      <Circle
                        cx={scrubCrosshairX}
                        cy={scrubCrosshairY}
                        r={4}
                        color={palette.white}
                      />
                    </>
                  ) : null}
                </Canvas>

                {/* Visible High / Low Callout Labels */}
                {extremeCallouts.high && activeIndex === null ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.extremeLabelWrap,
                      {
                        top: Math.max(2, extremeCallouts.high.y - 8),
                        left: extremeCallouts.high.alignLeft
                          ? Math.max(4, extremeCallouts.high.x - 74)
                          : Math.min(canvasWidth - 62, extremeCallouts.high.x + 19),
                      },
                    ]}
                  >
                    <AppText style={styles.extremeLabelText}>{extremeCallouts.high.label}</AppText>
                  </View>
                ) : null}

                {extremeCallouts.low && activeIndex === null ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.extremeLabelWrap,
                      {
                        top: Math.min(CANVAS_HEIGHT - 16, extremeCallouts.low.y - 8),
                        left: extremeCallouts.low.alignLeft
                          ? Math.max(4, extremeCallouts.low.x - 74)
                          : Math.min(canvasWidth - 62, extremeCallouts.low.x + 19),
                      },
                    ]}
                  >
                    <AppText style={styles.extremeLabelText}>{extremeCallouts.low.label}</AppText>
                  </View>
                ) : null}

                {/* Scrub OHLC + Timestamp HUD */}
                {scrubbedCandle ? (
                  <View pointerEvents="none" style={styles.ohlcHud}>
                    {scrubTimestamp ? (
                      <AppText style={styles.ohlcTimeText}>{scrubTimestamp}</AppText>
                    ) : null}
                    <AppText style={styles.ohlcMetricText}>
                      O {formatPerpAxisPrice(scrubbedCandle.candle.open)}
                    </AppText>
                    <AppText style={styles.ohlcMetricText}>
                      H {formatPerpAxisPrice(scrubbedCandle.candle.high)}
                    </AppText>
                    <AppText style={styles.ohlcMetricText}>
                      L {formatPerpAxisPrice(scrubbedCandle.candle.low)}
                    </AppText>
                    <AppText
                      style={[
                        styles.ohlcMetricText,
                        { color: scrubbedCandle.isUp ? '#27C840' : '#FF4B4B' },
                      ]}
                    >
                      C {formatPerpAxisPrice(scrubbedCandle.candle.close)}
                    </AppText>
                  </View>
                ) : null}
              </View>

              {/* Right Y-Axis Price Scale + Live Price & Countdown Badge */}
              <View style={styles.rightAxis} pointerEvents="none">
                {priceTicks.map((tick, idx) => (
                  <View
                    key={`ylabel-${idx}`}
                    style={[styles.yTickWrap, { top: Math.max(2, tick.y - 8) }]}
                  >
                    <AppText numberOfLines={1} style={styles.axisLabelText}>
                      {tick.label}
                    </AppText>
                  </View>
                ))}

                {livePrice > 0 ? (
                  <View
                    style={[
                      styles.livePriceBadge,
                      {
                        top: liveBadgeTop,
                        borderColor: accentColor,
                        backgroundColor:
                          accentColor === '#27C840'
                            ? 'rgba(20, 58, 28, 0.96)'
                            : 'rgba(66, 22, 24, 0.96)',
                      },
                    ]}
                  >
                    <AppText numberOfLines={1} style={styles.liveBadgePriceText}>
                      {formatPerpAxisPrice(livePrice)}
                    </AppText>
                    <AppText numberOfLines={1} style={styles.liveBadgeTimerText}>
                      {countdownLabel}
                    </AppText>
                  </View>
                ) : null}

                {scrubCrosshairY !== null && scrubPrice !== null ? (
                  <View
                    style={[
                      styles.scrubPricePill,
                      {
                        top: Math.max(4, Math.min(CANVAS_HEIGHT - 22, scrubCrosshairY - 10)),
                      },
                    ]}
                  >
                    <AppText numberOfLines={1} style={styles.scrubPillText}>
                      {formatPerpAxisPrice(scrubPrice)}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Bottom X-Axis Time Scale */}
            <View style={[styles.xAxisRow, { width: canvasWidth }]} pointerEvents="none">
              {timeTicks.map((tick, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === timeTicks.length - 1;

                const leftPos = isFirst
                  ? LEFT_INSET
                  : isLast
                    ? Math.max(LEFT_INSET, canvasWidth - 76)
                    : Math.max(LEFT_INSET, Math.min(canvasWidth - 76, tick.x - 36));

                return (
                  <View
                    key={`xlabel-${tick.index}-${idx}`}
                    style={[
                      styles.xTickWrap,
                      {
                        left: leftPos,
                        alignItems: isFirst ? 'flex-start' : isLast ? 'flex-end' : 'center',
                      },
                    ]}
                  >
                    <AppText numberOfLines={1} style={styles.axisLabelText}>
                      {tick.label}
                    </AppText>
                  </View>
                );
              })}

              {scrubCrosshairX !== null && scrubTimestamp !== null ? (
                <View
                  style={[
                    styles.scrubTimePill,
                    {
                      left: Math.max(4, Math.min(canvasWidth - 86, scrubCrosshairX - 42)),
                    },
                  ]}
                >
                  <AppText numberOfLines={1} style={styles.scrubPillText}>
                    {scrubTimestamp}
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
  wrapper: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 8,
    gap: 8,
  },
  timeframeGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tfButton: {
    minHeight: 32,
    minWidth: 34,
    paddingHorizontal: 7,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tfButtonActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  tfLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.45)',
    fontVariant: ['tabular-nums'],
  },
  tfLabelActive: {
    color: palette.white,
  },
  // Concentric radius: inner 8 + padding 3 = outer 11 (better-ui Principle #1)
  modeSwitchOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 11,
    padding: 3,
    gap: 2,
  },
  modeSwitchInner: {
    width: 30,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSwitchInnerActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  modeIcon: {
    width: 14,
    height: 14,
    opacity: 0.48,
  },
  modeIconActive: {
    opacity: 1,
  },
  scalePressed: {
    transform: [{ scale: 0.96 }],
  },
  chartSurface: {
    width: '100%',
    height: CHART_TOTAL_HEIGHT,
  },
  skeletonBox: {
    width: '100%',
    height: CHART_TOTAL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plotRow: {
    flexDirection: 'row',
    width: '100%',
    height: CANVAS_HEIGHT,
  },
  canvasBox: {
    height: CANVAS_HEIGHT,
    position: 'relative',
  },
  canvas: {
    flex: 1,
  },
  rightAxis: {
    width: RIGHT_AXIS_WIDTH,
    height: CANVAS_HEIGHT,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255, 255, 255, 0.06)',
    position: 'relative',
  },
  yTickWrap: {
    position: 'absolute',
    left: 6,
    right: 2,
  },
  axisLabelText: {
    fontFamily: Fonts.regular,
    fontSize: 10.5,
    color: 'rgba(255, 255, 255, 0.46)',
    fontVariant: ['tabular-nums'],
  },
  livePriceBadge: {
    position: 'absolute',
    left: 3,
    right: 1,
    height: LIVE_BADGE_HEIGHT,
    borderRadius: 7,
    borderWidth: 1,
    paddingHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  liveBadgePriceText: {
    fontFamily: Fonts.displayBold,
    fontSize: 10.5,
    lineHeight: 13,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  liveBadgeTimerText: {
    fontFamily: Fonts.regular,
    fontSize: 9.5,
    lineHeight: 12,
    color: 'rgba(255, 255, 255, 0.76)',
    fontVariant: ['tabular-nums'],
  },
  scrubPricePill: {
    position: 'absolute',
    left: 3,
    right: 1,
    height: 20,
    borderRadius: 5,
    backgroundColor: '#2F3136',
    paddingHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  scrubPillText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 10.5,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  extremeLabelWrap: {
    position: 'absolute',
    width: 58,
  },
  extremeLabelText: {
    fontFamily: Fonts.regular,
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.65)',
    fontVariant: ['tabular-nums'],
  },
  ohlcHud: {
    position: 'absolute',
    top: 4,
    left: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(26, 26, 26, 0.88)',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  ohlcTimeText: {
    fontFamily: Fonts.regular,
    fontSize: 10.5,
    color: 'rgba(255, 255, 255, 0.58)',
    fontVariant: ['tabular-nums'],
  },
  ohlcMetricText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 10.5,
    color: 'rgba(255, 255, 255, 0.86)',
    fontVariant: ['tabular-nums'],
  },
  xAxisRow: {
    height: X_AXIS_HEIGHT,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    position: 'relative',
  },
  xTickWrap: {
    position: 'absolute',
    top: 6,
    width: 72,
  },
  scrubTimePill: {
    position: 'absolute',
    top: 4,
    width: 84,
    height: 20,
    borderRadius: 5,
    backgroundColor: '#2F3136',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
