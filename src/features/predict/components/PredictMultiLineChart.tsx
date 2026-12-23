import { Canvas, Circle, DashPathEffect, Line, Path } from '@shopify/react-native-skia';
import { memo, useCallback, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictOutcomeItem, PredictTimeframeChartData } from '../domain/predictTypes';

type PredictMultiLineChartProps = {
  chartData: PredictTimeframeChartData;
  outcomes: PredictOutcomeItem[];
  isPriceMarket?: boolean;
  priceTarget?: string;
};

type Point = { x: number; y: number };

type ComputedPredictSeries = {
  outcome: PredictOutcomeItem;
  color: string;
  path: string;
  lastPoint: Point;
  labelTop: number;
  currentValue: string;
};

const CHART_HEIGHT = 224;

const LEFT_INSET = 2;

const RIGHT_LABEL_GUTTER = 76;

const VERTICAL_PADDING = 18;

const MIN_LABEL_GAP = 36;

const GRIDLINE_COUNT = 5;

const GRID_DASH_INTERVALS = [3, 4];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Sharp, authentic trading polyline (matching Jupiter Prediction's live market chart)
 * instead of artificial smooth waves.
 */
function createLinearPath(points: Point[]): string {
  if (points.length < 2) {
    return '';
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;

  for (let i = 1; i < points.length; i += 1) {
    d += ` L ${points[i].x.toFixed(2)} ${points[i].y.toFixed(2)}`;
  }

  return d;
}

function resolveLabelTops(rawTops: number[], maxTop: number): number[] {
  if (rawTops.length <= 1) {
    return rawTops.map((top) => clamp(top, 0, maxTop));
  }

  const indexed = rawTops.map((top, index) => ({
    index,
    top: clamp(top, 0, maxTop),
  }));

  indexed.sort((a, b) => a.top - b.top);

  for (let i = 1; i < indexed.length; i += 1) {
    const prev = indexed[i - 1];
    const curr = indexed[i];

    if (curr.top - prev.top < MIN_LABEL_GAP) {
      curr.top = prev.top + MIN_LABEL_GAP;
    }
  }

  const last = indexed[indexed.length - 1];

  if (last.top > maxTop) {
    const overflow = last.top - maxTop;
    last.top = maxTop;

    for (let i = indexed.length - 2; i >= 0; i -= 1) {
      const next = indexed[i + 1];
      const curr = indexed[i];

      if (next.top - curr.top < MIN_LABEL_GAP) {
        curr.top = Math.max(0, next.top - MIN_LABEL_GAP);
      } else {
        curr.top = Math.max(0, curr.top - overflow);
      }
    }
  }

  const resolved = Array.from({ length: rawTops.length }, () => 0);

  for (const item of indexed) {
    resolved[item.index] = item.top;
  }

  return resolved;
}

export const PredictMultiLineChart = memo(function PredictMultiLineChart({
  chartData,
  outcomes,
  isPriceMarket = false,
  priceTarget,
}: PredictMultiLineChartProps) {
  const { width: windowWidth } = useWindowDimensions();
  const initialWidth = Math.max(240, windowWidth - 36);
  const [dimensions, setDimensions] = useState({ width: initialWidth, height: CHART_HEIGHT });

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { width: layoutWidth, height: layoutHeight } = event.nativeEvent.layout;

    if (layoutWidth > 0 && layoutHeight > 0) {
      setDimensions((prev) => {
        if (Math.abs(prev.width - layoutWidth) < 1 && Math.abs(prev.height - layoutHeight) < 1) {
          return prev;
        }

        return { width: layoutWidth, height: layoutHeight };
      });
    }
  }, []);

  const usableWidth = Math.max(24, dimensions.width - LEFT_INSET - RIGHT_LABEL_GUTTER);
  const tipRightX = LEFT_INSET + usableWidth;

  const gridYs = useMemo(() => {
    const usableHeight = Math.max(24, dimensions.height - VERTICAL_PADDING * 2);
    const ys: number[] = [];

    for (let i = 0; i < GRIDLINE_COUNT; i += 1) {
      const ratio = i / (GRIDLINE_COUNT - 1);

      ys.push(VERTICAL_PADDING + ratio * usableHeight);
    }

    return ys;
  }, [dimensions.height]);

  const computedSeries = useMemo<ComputedPredictSeries[]>(() => {
    const { height } = dimensions;
    const usableHeight = Math.max(24, height - VERTICAL_PADDING * 2);
    const points = chartData.points;

    if (points.length < 2) {
      return [];
    }

    const seriesKeys = outcomes.slice(0, 3).map((o) => o.id);

    let minVal = Infinity;
    let maxVal = -Infinity;

    for (const pt of points) {
      for (const key of seriesKeys) {
        const val = pt[key];

        if (Number.isFinite(val)) {
          minVal = Math.min(minVal, val);
          maxVal = Math.max(maxVal, val);
        }
      }
    }

    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
      minVal = 0;
      maxVal = 100;
    }

    // Add breathing room above/below so lines never hug the top/bottom edge tightly.
    const rawSpan = maxVal - minVal;
    const pad = Math.max(3, rawSpan * 0.14);
    const domainMin = Math.max(0, minVal - pad);
    const domainMax = Math.min(100, maxVal + pad);
    const range = Math.max(4, domainMax - domainMin);

    const draftSeries: Omit<ComputedPredictSeries, 'labelTop'>[] = [];

    for (const key of seriesKeys) {
      const outcome = outcomes.find((o) => o.id === key);

      if (!outcome) {
        continue;
      }

      const seriesPoints: Point[] = [];

      for (let idx = 0; idx < points.length; idx += 1) {
        const rawVal = points[idx][key];

        if (Number.isFinite(rawVal)) {
          const x = LEFT_INSET + (idx / (points.length - 1)) * usableWidth;
          const y = height - VERTICAL_PADDING - ((rawVal - domainMin) / range) * usableHeight;

          seriesPoints.push({ x, y });
        }
      }

      if (seriesPoints.length < 2) {
        continue;
      }

      const path = createLinearPath(seriesPoints);
      const lastPoint = seriesPoints[seriesPoints.length - 1];
      const pct = outcome.probabilityPercent;
      const currentValue = pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;

      draftSeries.push({
        outcome,
        color: outcome.color,
        path,
        lastPoint,
        currentValue,
      });
    }

    const resolvedTops = resolveLabelTops(
      draftSeries.map((item) => item.lastPoint.y - 16),
      Math.max(0, height - 34),
    );

    return draftSeries.map((item, idx) => ({
      ...item,
      labelTop: resolvedTops[idx] ?? clamp(item.lastPoint.y - 16, 0, Math.max(0, height - 34)),
    }));
  }, [dimensions, usableWidth, chartData.points, outcomes]);

  const targetY = useMemo(() => dimensions.height * 0.78, [dimensions.height]);

  return (
    <View style={styles.container}>
      <View style={styles.canvasWrapper} onLayout={handleLayout}>
        <Canvas style={StyleSheet.absoluteFill}>
          {/* Subtle dashed horizontal reference gridlines */}
          {gridYs.map((y, idx) => (
            <Line
              key={`grid-${idx}`}
              p1={{ x: LEFT_INSET, y }}
              p2={{ x: tipRightX, y }}
              color="rgba(255, 255, 255, 0.08)"
              strokeWidth={1}
            >
              <DashPathEffect intervals={GRID_DASH_INTERVALS} />
            </Line>
          ))}

          {/* Target reference line for crypto price markets */}
          {isPriceMarket ? (
            <Line
              p1={{ x: LEFT_INSET, y: targetY }}
              p2={{ x: tipRightX, y: targetY }}
              color="rgba(255, 255, 255, 0.22)"
              strokeWidth={1}
            />
          ) : null}

          {/* Crisp market probability series lines */}
          {computedSeries.map((series) => (
            <Path
              key={series.outcome.id}
              path={series.path}
              style="stroke"
              strokeWidth={2.1}
              color={series.color}
              strokeCap="round"
              strokeJoin="round"
            />
          ))}

          {/* Dual-ring glowing live endpoint markers */}
          {computedSeries.map((series) => (
            <Circle
              key={`outer-halo-${series.outcome.id}`}
              cx={series.lastPoint.x}
              cy={series.lastPoint.y}
              r={10}
              color={series.color}
              opacity={0.18}
            />
          ))}

          {computedSeries.map((series) => (
            <Circle
              key={`inner-halo-${series.outcome.id}`}
              cx={series.lastPoint.x}
              cy={series.lastPoint.y}
              r={6.2}
              color={series.color}
              opacity={0.32}
            />
          ))}

          {computedSeries.map((series) => (
            <Circle
              key={`tip-${series.outcome.id}`}
              cx={series.lastPoint.x}
              cy={series.lastPoint.y}
              r={3.5}
              color={series.color}
            />
          ))}
        </Canvas>

        {/* Stacked right-edge outcome name + bold percentage tags */}
        <View style={styles.labelsOverlay}>
          {isPriceMarket && priceTarget ? (
            <View style={[styles.targetBadge, { top: targetY - 12 }]}>
              <AppText style={styles.targetBadgeText}>{priceTarget}</AppText>
            </View>
          ) : (
            computedSeries.map((series) => (
              <View
                key={`label-${series.outcome.id}`}
                style={[
                  styles.percentageLabel,
                  {
                    top: series.labelTop,
                    left: tipRightX + 12,
                  },
                ]}
              >
                <AppText
                  style={[styles.outcomeTagName, { color: series.color }]}
                  numberOfLines={1}
                >
                  {series.outcome.name}
                </AppText>
                <AppText
                  style={[styles.percentageText, { color: series.color }]}
                  numberOfLines={1}
                >
                  {series.currentValue}
                </AppText>
              </View>
            ))
          )}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: 18,
    marginTop: 4,
    marginBottom: 8,
  },
  canvasWrapper: {
    width: '100%',
    height: CHART_HEIGHT,
    position: 'relative',
  },
  labelsOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
  },
  percentageLabel: {
    position: 'absolute',
    right: 0,
    justifyContent: 'center',
  },
  outcomeTagName: {
    fontFamily: Fonts.displayMedium,
    fontSize: 10.5,
    lineHeight: 13,
    opacity: 0.85,
  },
  percentageText: {
    fontFamily: Fonts.displayBold,
    fontSize: 16.5,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  targetBadge: {
    position: 'absolute',
    right: 0,
    backgroundColor: '#262626',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  targetBadgeText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    color: '#FFFFFF',
  },
});
