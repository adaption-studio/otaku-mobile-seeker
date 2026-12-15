import { Canvas, Circle, Line, Path } from '@shopify/react-native-skia';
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

const CHART_HEIGHT = 176;

const LEFT_INSET = 3;

const RIGHT_LABEL_GUTTER = 58;

const VERTICAL_PADDING = 16;

const MIN_LABEL_GAP = 18;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function createBezierPath(points: Point[], minY: number, maxY: number): string {
  if (points.length < 2) {
    return '';
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const tension = 0.25;
    const cp1x = p1.x + ((p2.x - p0.x) / 6) * tension * 6;
    const cp1y = clamp(p1.y + ((p2.y - p0.y) / 6) * tension * 6, minY, maxY);
    const cp2x = p2.x - ((p3.x - p1.x) / 6) * tension * 6;
    const cp2y = clamp(p2.y - ((p3.y - p1.y) / 6) * tension * 6, minY, maxY);

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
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

  for (let i = 1; i < indexed.length; i++) {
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

    for (let i = indexed.length - 2; i >= 0; i--) {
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
  const initialWidth = Math.max(240, windowWidth - 40);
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

  // Compute paths and endpoint positions within the measured inner viewport
  const computedSeries = useMemo<ComputedPredictSeries[]>(() => {
    const { height } = dimensions;
    const usableHeight = Math.max(24, height - VERTICAL_PADDING * 2);
    const minControlY = 6;
    const maxControlY = height - 6;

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

    const range = maxVal - minVal || 1;

    const draftSeries: Omit<ComputedPredictSeries, 'labelTop'>[] = [];

    for (const key of seriesKeys) {
      const outcome = outcomes.find((o) => o.id === key);

      if (!outcome) {
        continue;
      }

      const seriesPoints: Point[] = [];

      for (let idx = 0; idx < points.length; idx++) {
        const rawVal = points[idx][key];

        if (Number.isFinite(rawVal)) {
          const x = LEFT_INSET + (idx / (points.length - 1)) * usableWidth;
          const y = height - VERTICAL_PADDING - ((rawVal - minVal) / range) * usableHeight;

          seriesPoints.push({ x, y });
        }
      }

      if (seriesPoints.length < 2) {
        continue;
      }

      const path = createBezierPath(seriesPoints, minControlY, maxControlY);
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
      draftSeries.map((item) => item.lastPoint.y - 9),
      Math.max(0, height - 20),
    );

    return draftSeries.map((item, idx) => ({
      ...item,
      labelTop: resolvedTops[idx] ?? clamp(item.lastPoint.y - 9, 0, Math.max(0, height - 20)),
    }));
  }, [dimensions, usableWidth, chartData.points, outcomes]);

  const targetY = useMemo(() => {
    return dimensions.height * 0.78;
  }, [dimensions.height]);

  const tipRightX = LEFT_INSET + usableWidth;

  return (
    <View style={styles.container}>
      <View style={styles.canvasWrapper} onLayout={handleLayout}>
        <Canvas style={StyleSheet.absoluteFill}>
          {/* Target reference line for crypto price markets */}
          {isPriceMarket ? (
            <Line
              p1={{ x: LEFT_INSET, y: targetY }}
              p2={{ x: tipRightX, y: targetY }}
              color="rgba(255, 255, 255, 0.2)"
              strokeWidth={1}
            />
          ) : null}

          {/* Render series lines */}
          {computedSeries.map((series) => (
            <Path
              key={series.outcome.id}
              path={series.path}
              style="stroke"
              strokeWidth={2.6}
              color={series.color}
              strokeCap="round"
              strokeJoin="round"
            />
          ))}

          {/* Endpoint tip dot on every series so every outcome tip is clearly visible */}
          {computedSeries.map((series, idx) => (
            <Circle
              key={`halo-${series.outcome.id}`}
              cx={series.lastPoint.x}
              cy={series.lastPoint.y}
              r={idx === 0 ? 7.5 : 6}
              color={series.color}
              opacity={idx === 0 ? 0.26 : 0.16}
            />
          ))}

          {computedSeries.map((series) => (
            <Circle
              key={`tip-${series.outcome.id}`}
              cx={series.lastPoint.x}
              cy={series.lastPoint.y}
              r={3.8}
              color={series.color}
            />
          ))}
        </Canvas>

        {/* Right-edge percentage tags positioned cleanly to the right of the tip dots */}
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
                    left: tipRightX + 10,
                  },
                ]}
              >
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
    paddingHorizontal: 20,
    marginTop: 6,
    marginBottom: 10,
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
  percentageText: {
    fontFamily: Fonts.displayBold,
    fontSize: 13.5,
    lineHeight: 18,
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
