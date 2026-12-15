import { Canvas, Circle, Line, Path, RoundedRect } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { memo, useCallback, useMemo, useState } from 'react';
import {
  PanResponder,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { AppSkeleton } from '@/design/components/AppSkeleton';
import type { CandleData, ChartMode } from '../domain/tokenTypes';

const CANDLE_STICK_ICON = require('@/assets/token-details-screen/candle-stick.svg');

const LINE_CHART_ICON = require('@/assets/token-details-screen/line-chart.svg');

const CHART_HEIGHT = 128;

const LINE_LEFT_INSET = 3;

const LINE_RIGHT_INSET = 46;

const LINE_TOP_INSET = 12;

const LINE_BOTTOM_INSET = 28;

const CANDLE_RIGHT_INSET = 16;

const CANDLE_TOP_INSET = 10;

const CANDLE_BOTTOM_INSET = 32;

type Point = { x: number; y: number };

type LineChartGeometry = {
  svgPath: string;
  points: Point[];
  tipPoint: Point;
  plotWidth: number;
};

type CandleItemRender = {
  x: number;
  highY: number;
  lowY: number;
  bodyY: number;
  bodyHeight: number;
  bodyWidth: number;
  color: string;
  candle: CandleData;
};

type TokenPriceChartProps = {
  data: number[];
  candles?: CandleData[];
  isPositive?: boolean;
  isLoading?: boolean;
  chartMode: ChartMode;
  onToggleChartMode: (mode: ChartMode) => void;
  onScrub?: (value: number) => void;
  onScrubEnd?: () => void;
};

export const TokenPriceChart = memo(function TokenPriceChart({
  data,
  candles,
  isPositive = true,
  isLoading = false,
  chartMode,
  onToggleChartMode,
  onScrub,
  onScrubEnd,
}: TokenPriceChartProps) {
  const { width: windowWidth } = useWindowDimensions();
  const initialWidth = Math.max(260, windowWidth - 38);
  const [dimensions, setDimensions] = useState({ width: initialWidth, height: CHART_HEIGHT });
  const [activePoint, setActivePoint] = useState<Point | null>(null);
  const [activeCandleIndex, setActiveCandleIndex] = useState<number | null>(null);

  const strokeColor = isPositive ? '#27C840' : '#FF4B4B';

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { width: layoutWidth, height: layoutHeight } = event.nativeEvent.layout;

    if (layoutWidth > 0 && layoutHeight > 0) {
      setDimensions((prev) => {
        if (
          Math.abs(prev.width - layoutWidth) < 1 &&
          Math.abs(prev.height - layoutHeight) < 1
        ) {
          return prev;
        }

        return { width: layoutWidth, height: layoutHeight };
      });
    }
  }, []);

  // 1. Line chart spline path with right tip inset so the live endpoint & tip dot are always clearly visible
  const lineChart = useMemo<LineChartGeometry | null>(() => {
    const { width, height } = dimensions;

    if (width <= 0 || height <= 0 || !data || data.length < 2) {
      return null;
    }

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const plotWidth = Math.max(24, width - LINE_LEFT_INSET - LINE_RIGHT_INSET);
    const usableHeight = Math.max(24, height - LINE_TOP_INSET - LINE_BOTTOM_INSET);
    const minControlY = 4;
    const maxControlY = height - 6;

    const points: Point[] = data.map((val, idx) => ({
      x: LINE_LEFT_INSET + (idx / (data.length - 1)) * plotWidth,
      y: height - LINE_BOTTOM_INSET - ((val - min) / range) * usableHeight,
    }));

    let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;

    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];

      const tension = 0.32;
      const cp1x = p1.x + ((p2.x - p0.x) / 6) * tension * 6;
      const rawCp1y = p1.y + ((p2.y - p0.y) / 6) * tension * 6;
      const cp1y = Math.max(minControlY, Math.min(maxControlY, rawCp1y));
      const cp2x = p2.x - ((p3.x - p1.x) / 6) * tension * 6;
      const rawCp2y = p2.y - ((p3.y - p1.y) / 6) * tension * 6;
      const cp2y = Math.max(minControlY, Math.min(maxControlY, rawCp2y));

      d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    }

    const tipPoint = points[points.length - 1];

    return { svgPath: d, points, tipPoint, plotWidth };
  }, [data, dimensions]);

  // 2. Candlestick layout calculation with right & bottom breathing room so the latest candle is never occluded
  const candleChart = useMemo<CandleItemRender[] | null>(() => {
    if (!candles || candles.length === 0) {
      return null;
    }

    const { width, height } = dimensions;

    if (width <= 0 || height <= 0) {
      return null;
    }

    const min = Math.min(...candles.map((c) => c.low));
    const max = Math.max(...candles.map((c) => c.high));
    const range = max - min || 1;
    const plotWidth = Math.max(24, width - CANDLE_RIGHT_INSET);
    const usableHeight = Math.max(24, height - CANDLE_TOP_INSET - CANDLE_BOTTOM_INSET);

    const count = candles.length;
    const slotWidth = plotWidth / count;
    const bodyWidth = Math.max(3.2, Math.min(6.5, slotWidth * 0.72));

    return candles.map((c, i) => {
      const x = i * slotWidth + slotWidth / 2;
      const highY = height - CANDLE_BOTTOM_INSET - ((c.high - min) / range) * usableHeight;
      const lowY = height - CANDLE_BOTTOM_INSET - ((c.low - min) / range) * usableHeight;

      const upperVal = Math.max(c.open, c.close);
      const lowerVal = Math.min(c.open, c.close);
      const bodyTopY = height - CANDLE_BOTTOM_INSET - ((upperVal - min) / range) * usableHeight;
      const bodyBottomY = height - CANDLE_BOTTOM_INSET - ((lowerVal - min) / range) * usableHeight;
      const bodyHeight = Math.max(2.5, bodyBottomY - bodyTopY);

      const isBullish = c.close >= c.open;
      const color = isBullish ? '#27C840' : '#FF4B4B';

      return {
        x,
        highY,
        lowY,
        bodyY: bodyTopY,
        bodyHeight,
        bodyWidth,
        color,
        candle: c,
      };
    });
  }, [candles, dimensions]);

  // Scrub handler
  const updateScrubFromX = useCallback(
    (touchX: number) => {
      if (!onScrub) {
        return;
      }

      if (chartMode === 'candles' && candleChart && candleChart.length > 0) {
        const plotWidth = Math.max(24, dimensions.width - CANDLE_RIGHT_INSET);
        const clampedX = Math.max(0, Math.min(touchX, plotWidth));
        const slotWidth = plotWidth / candleChart.length;

        const index = Math.max(
          0,
          Math.min(Math.floor(clampedX / slotWidth), candleChart.length - 1),
        );

        const item = candleChart[index];

        setActiveCandleIndex(index);
        setActivePoint({ x: item.x, y: item.bodyY });
        onScrub(item.candle.close);

        return;
      }

      if (lineChart && lineChart.points.length >= 2) {
        const clampedX = Math.max(
          LINE_LEFT_INSET,
          Math.min(touchX, LINE_LEFT_INSET + lineChart.plotWidth),
        );

        const normalizedRatio = (clampedX - LINE_LEFT_INSET) / lineChart.plotWidth;
        const rawIndex = normalizedRatio * (data.length - 1);
        const lowerIndex = Math.floor(rawIndex);
        const upperIndex = Math.min(lowerIndex + 1, data.length - 1);
        const fraction = rawIndex - lowerIndex;

        const scrubbedValue =
          data[lowerIndex] + (data[upperIndex] - data[lowerIndex]) * fraction;

        const pLower = lineChart.points[lowerIndex];
        const pUpper = lineChart.points[upperIndex];

        const scrubPoint: Point = {
          x: clampedX,
          y: pLower.y + (pUpper.y - pLower.y) * fraction,
        };

        setActivePoint(scrubPoint);
        onScrub(scrubbedValue);
      }
    },
    [chartMode, candleChart, lineChart, data, dimensions.width, onScrub],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_evt, gestureState) =>
          Math.abs(gestureState.dx) > 5 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.2,
        onPanResponderGrant: (evt) => {
          updateScrubFromX(evt.nativeEvent.locationX);
        },
        onPanResponderMove: (evt) => {
          updateScrubFromX(evt.nativeEvent.locationX);
        },
        onPanResponderRelease: () => {
          setActivePoint(null);
          setActiveCandleIndex(null);
          onScrubEnd?.();
        },
        onPanResponderTerminate: () => {
          setActivePoint(null);
          setActiveCandleIndex(null);
          onScrubEnd?.();
        },
        onPanResponderTerminationRequest: () => true,
      }),
    [updateScrubFromX, onScrubEnd],
  );

  return (
    <View style={styles.container}>
      <View style={styles.viewportBox} onLayout={handleLayout}>
        {isLoading ? (
          <AppSkeleton
            isLoading={true}
            containerStyle={styles.loadingContainer}
            layout={[{ width: '100%', height: CHART_HEIGHT - 16, borderRadius: 16 }]}
          />
        ) : (
          <View style={styles.chartInteractiveArea} {...panResponder.panHandlers}>
            {dimensions.width > 0 && dimensions.height > 0 && (
              <Canvas style={{ width: dimensions.width, height: dimensions.height }}>
                {chartMode === 'candles' && candleChart ? (
                  <>
                    {/* Render Candlesticks */}
                    {candleChart.map((c, i) => (
                      <Line
                        key={`wick-${i}`}
                        p1={{ x: c.x, y: c.highY }}
                        p2={{ x: c.x, y: c.lowY }}
                        color={c.color}
                        strokeWidth={1.3}
                        strokeCap="round"
                      />
                    ))}

                    {candleChart.map((c, i) => (
                      <RoundedRect
                        key={`body-${i}`}
                        x={c.x - c.bodyWidth / 2}
                        y={c.bodyY}
                        width={c.bodyWidth}
                        height={c.bodyHeight}
                        r={1.5}
                        color={c.color}
                      />
                    ))}

                    {/* Active scrub candle indicator */}
                    {activeCandleIndex !== null && candleChart[activeCandleIndex] && (
                      <>
                        <Line
                          p1={{ x: candleChart[activeCandleIndex].x, y: 0 }}
                          p2={{ x: candleChart[activeCandleIndex].x, y: dimensions.height }}
                          color="rgba(255, 255, 255, 0.15)"
                          strokeWidth={1}
                        />
                        <Circle
                          cx={candleChart[activeCandleIndex].x}
                          cy={candleChart[activeCandleIndex].bodyY}
                          r={4}
                          color="#FFFFFF"
                        />
                      </>
                    )}
                  </>
                ) : lineChart ? (
                  <>
                    {/* Render Line Chart */}
                    <Path
                      path={lineChart.svgPath}
                      color={strokeColor}
                      style="stroke"
                      strokeWidth={2.8}
                      strokeCap="round"
                      strokeJoin="round"
                    />

                    {/* Live endpoint tip dot when idle, or active scrub cursor while dragging */}
                    {activePoint ? (
                      <>
                        <Circle
                          cx={activePoint.x}
                          cy={activePoint.y}
                          r={8}
                          color={strokeColor}
                          opacity={0.3}
                        />
                        <Circle
                          cx={activePoint.x}
                          cy={activePoint.y}
                          r={4.5}
                          color="#FFFFFF"
                        />
                      </>
                    ) : (
                      <>
                        <Circle
                          cx={lineChart.tipPoint.x}
                          cy={lineChart.tipPoint.y}
                          r={7.5}
                          color={strokeColor}
                          opacity={0.24}
                        />
                        <Circle
                          cx={lineChart.tipPoint.x}
                          cy={lineChart.tipPoint.y}
                          r={3.8}
                          color={strokeColor}
                        />
                      </>
                    )}
                  </>
                ) : null}
              </Canvas>
            )}
          </View>
        )}
      </View>

      {/* Mode toggle overlay: Candlestick vs Line */}
      <View style={styles.modeToggle}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Candlestick chart"
          onPress={() => onToggleChartMode('candles')}
          style={[
            styles.modeButton,
            chartMode === 'candles' && styles.modeButtonActive,
          ]}
        >
          <Image
            source={CANDLE_STICK_ICON}
            style={[
              styles.modeIcon,
              chartMode === 'candles' && styles.modeIconActive,
            ]}
            contentFit="contain"
          />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Line chart"
          onPress={() => onToggleChartMode('line')}
          style={[
            styles.modeButton,
            chartMode === 'line' && styles.modeButtonActive,
          ]}
        >
          <Image
            source={LINE_CHART_ICON}
            style={[
              styles.modeIcon,
              chartMode === 'line' && styles.modeIconActive,
            ]}
            contentFit="contain"
          />
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 19,
    height: CHART_HEIGHT + 8,
    marginBottom: 8,
    position: 'relative',
    justifyContent: 'center',
  },
  viewportBox: {
    width: '100%',
    height: CHART_HEIGHT,
  },
  chartInteractiveArea: {
    width: '100%',
    height: CHART_HEIGHT,
    justifyContent: 'center',
  },
  loadingContainer: {
    width: '100%',
    height: CHART_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeToggle: {
    position: 'absolute',
    right: 19,
    bottom: -2,
    width: 72,
    height: 33,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 3,
  },
  modeButton: {
    width: 32,
    height: 27,
    borderRadius: 100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeButtonActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  modeIcon: {
    width: 15,
    height: 15,
    opacity: 0.5,
  },
  modeIconActive: {
    opacity: 1,
  },
});
