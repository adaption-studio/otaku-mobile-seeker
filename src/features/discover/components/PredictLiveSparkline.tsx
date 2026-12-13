import { Canvas, LinearGradient, Path, vec } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

type PredictLiveSparklineProps = {
  seedId: string;
  probabilityPercent: number;
  accentColor?: string;
  width?: number;
  height?: number;
};

function hashSeed(input: string): number {
  let hash = 0;

  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) % 997;
  }

  return hash;
}

function buildSparklineSeries(seedId: string, targetProb: number): number[] {
  const clamped = Math.max(10, Math.min(90, targetProb));
  const seed = hashSeed(seedId);
  const start = Math.max(12, Math.min(88, clamped + ((seed % 24) - 12)));
  const mid1 = Math.max(10, Math.min(92, (start + clamped) / 2 + ((seed % 16) - 8)));
  const mid2 = Math.max(10, Math.min(92, clamped + (((seed >> 2) % 14) - 7)));
  const mid3 = Math.max(10, Math.min(92, clamped + (((seed >> 3) % 10) - 4)));

  return [start, (start + mid1) / 2, mid1, mid2, mid3, clamped];
}

function buildSmoothPaths(values: number[], width: number, height: number) {
  const paddingY = 4;
  const usableHeight = height - paddingY * 2;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const points = values.map((val, idx) => ({
    x: (idx / (values.length - 1)) * width,
    y: height - paddingY - ((val - min) / range) * usableHeight,
  }));

  const first = points[0];

  if (!first) return { linePath: '', fillPath: '' };

  let linePath = `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;

  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)] ?? first;
    const p1 = points[i] ?? first;
    const p2 = points[i + 1] ?? p1;
    const p3 = points[Math.min(points.length - 1, i + 2)] ?? p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    linePath += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  const last = points[points.length - 1] ?? first;
  const fillPath = `${linePath} L ${last.x.toFixed(2)} ${height.toFixed(2)} L ${first.x.toFixed(2)} ${height.toFixed(2)} Z`;

  return { linePath, fillPath };
}

/** Skia smooth sparkline with vertical gradient fade for live prediction cards. */
export const PredictLiveSparkline = memo(function PredictLiveSparkline({
  seedId,
  probabilityPercent,
  accentColor = '#F59E0B',
  width = 258,
  height = 42,
}: PredictLiveSparklineProps) {
  const { linePath, fillPath } = useMemo(() => {
    const series = buildSparklineSeries(seedId, probabilityPercent);

    return buildSmoothPaths(series, width, height);
  }, [seedId, probabilityPercent, width, height]);

  if (!linePath) return null;

  return (
    <View style={[styles.wrapper, { width, height }]}>
      <Canvas style={{ width, height }}>
        <Path path={fillPath} style="fill">
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, height)}
            colors={[`${accentColor}4D`, `${accentColor}00`]}
          />
        </Path>
        <Path
          path={linePath}
          style="stroke"
          strokeWidth={2}
          strokeCap="round"
          strokeJoin="round"
          color={accentColor}
        />
      </Canvas>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
  },
});
