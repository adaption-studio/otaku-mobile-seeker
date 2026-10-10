import { Canvas, Path } from '@shopify/react-native-skia';
import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

type Point = { x: number; y: number };

type AgentWaveChartProps = {
  data: number[];
  color?: string;
  strokeWidth?: number;
};

const DEFAULT_LINE_COLOR = '#27C840';

export const AgentWaveChart = memo(function AgentWaveChart({
  data,
  color = DEFAULT_LINE_COLOR,
  strokeWidth = 2.5,
}: AgentWaveChartProps) {
  const [chartWidth, setChartWidth] = useState(330);
  const height = 88;

  const svgPath = useMemo(() => {
    if (!data || data.length < 2) return '';

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const paddingY = 8;
    const usableHeight = height - paddingY * 2;

    const points: Point[] = data.map((val, idx) => ({
      x: (idx / (data.length - 1)) * chartWidth,
      y: height - paddingY - ((val - min) / range) * usableHeight,
    }));

    let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;

    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    }

    return d;
  }, [data, chartWidth]);

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;

        if (w > 0) setChartWidth(w);
      }}
    >
      {svgPath ? (
        <Canvas style={{ width: chartWidth, height }}>
          <Path
            path={svgPath}
            style="stroke"
            strokeWidth={strokeWidth}
            color={color}
            strokeCap="round"
            strokeJoin="round"
          />
        </Canvas>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 88,
    marginVertical: 12,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
});
