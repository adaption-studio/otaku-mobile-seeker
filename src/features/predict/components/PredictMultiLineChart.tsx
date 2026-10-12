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

function createBezierPath(points: Point[]): string {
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
    const cp1y = p1.y + ((p2.y - p0.y) / 6) * tension * 6;
    const cp2x = p2.x - ((p3.x - p1.x) / 6) * tension * 6;
    const cp2y = p2.y - ((p3.y - p1.y) / 6) * tension * 6;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  return d;
}

export const PredictMultiLineChart = memo(function PredictMultiLineChart({
  chartData,
  outcomes,
  isPriceMarket = false,
  priceTarget,
}: PredictMultiLineChartProps) {
  const { width: windowWidth } = useWindowDimensions();
  const initialWidth = Math.max(260, windowWidth - 40);
  const [dimensions, setDimensions] = useState({ width: initialWidth, height: 170 });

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

  // Compute paths and endpoint positions
  const computedSeries = useMemo(() => {
    const { width, height } = dimensions;
    const paddingRight = 48; // room for right edge markers
    const usableWidth = Math.max(10, width - paddingRight);
    const usableHeight = height - 32;

    const points = chartData.points;

    if (points.length < 2) {
      return [];
    }

    // Determine the series keys: outcome ids or 'up'/'down'
    const seriesKeys = outcomes.slice(0, 3).map((o) => o.id);

    // Find global min and max across all series for proper relative scale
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

    return seriesKeys
      .map((key) => {
        const outcome = outcomes.find((o) => o.id === key);

        if (!outcome) {
          return null;
        }

        const seriesPoints: Point[] = points
          .filter((pt) => Number.isFinite(pt[key]))
          .map((pt, idx) => {
            const rawVal = pt[key];
            const x = (idx / (points.length - 1)) * usableWidth;
            const y = height - 16 - ((rawVal - minVal) / range) * usableHeight;

            return { x, y };
          });

        if (seriesPoints.length < 2) {
          return null;
        }

        const path = createBezierPath(seriesPoints);
        const lastPoint = seriesPoints[seriesPoints.length - 1];

        return {
          outcome,
          color: outcome.color,
          path,
          lastPoint,
          currentValue: `${outcome.probabilityPercent}%`,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);
  }, [dimensions, chartData.points, outcomes]);

  // Target line for crypto price markets
  const targetY = useMemo(() => {
    return dimensions.height * 0.78;
  }, [dimensions.height]);

  const targetRightX = dimensions.width - 50;

  return (
    <View style={styles.container} onLayout={handleLayout}>
      <View style={[styles.canvasWrapper, { width: dimensions.width, height: dimensions.height }]}>
        <Canvas style={StyleSheet.absoluteFill}>
          {/* Target reference dashed line for crypto */}
          {isPriceMarket ? (
            <Line
              p1={{ x: 0, y: targetY }}
              p2={{ x: targetRightX, y: targetY }}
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
              strokeWidth={2.8}
              color={series.color}
              strokeCap="round"
              strokeJoin="round"
            />
          ))}

          {/* Glowing dot on the primary series endpoint */}
          {computedSeries.length > 0 && computedSeries[0].lastPoint ? (
            <>
              <Circle
                cx={computedSeries[0].lastPoint.x}
                cy={computedSeries[0].lastPoint.y}
                r={8}
                color={computedSeries[0].color}
                opacity={0.3}
              />
              <Circle
                cx={computedSeries[0].lastPoint.x}
                cy={computedSeries[0].lastPoint.y}
                r={4}
                color={computedSeries[0].color}
              />
            </>
          ) : null}
        </Canvas>

        {/* Right edge percentage tags (from Screenshot 1 & Screenshot 3) */}
        <View style={styles.labelsOverlay}>
          {isPriceMarket && priceTarget ? (
            <View style={[styles.targetBadge, { top: targetY - 12 }]}>
              <AppText style={styles.targetBadgeText}>{priceTarget}</AppText>
            </View>
          ) : (
            computedSeries.map((series) => {
              const topY = Math.max(0, Math.min(dimensions.height - 24, series.lastPoint.y - 10));

              return (
                <View key={`label-${series.outcome.id}`} style={[styles.percentageLabel, { top: topY }]}>
                  <AppText style={[styles.percentageText, { color: series.color }]}>
                    {series.currentValue}
                  </AppText>
                </View>
              );
            })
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
    position: 'relative',
    overflow: 'hidden',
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
    right: 4,
    minWidth: 40,
    alignItems: 'flex-start',
  },
  percentageText: {
    fontFamily: Fonts.displayBold,
    fontSize: 15,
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
