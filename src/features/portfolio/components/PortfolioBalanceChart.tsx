import { Canvas, Circle, Path } from "@shopify/react-native-skia";
import { memo, useCallback, useMemo, useState } from "react";
import {
  PanResponder,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";

type Point = { x: number; y: number };

type PortfolioBalanceChartProps = {
  data: number[];
  color?: string;
  strokeWidth?: number;
  onScrub?: (value: number) => void;
  onScrubEnd?: () => void;
  style?: StyleProp<ViewStyle>;
};

const DEFAULT_LINE_COLOR = "rgba(255, 255, 255, 0.40)";

export const PortfolioBalanceChart = memo(function PortfolioBalanceChart({
  data,
  color = DEFAULT_LINE_COLOR,
  strokeWidth = 2,
  onScrub,
  onScrubEnd,
  style,
}: PortfolioBalanceChartProps) {
  const { width: windowWidth } = useWindowDimensions();
  // Available width: screen minus list padding (16*2), card padding (24*2), and card border (1*2)
  const initialWidth = Math.max(200, windowWidth - 82);
  const [dimensions, setDimensions] = useState({ width: initialWidth, height: 36 });
  const [activePoint, setActivePoint] = useState<Point | null>(null);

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

  const chart = useMemo<{ svgPath: string; points: Point[] } | null>(() => {
    const { width, height } = dimensions;

    if (width <= 0 || height <= 0 || !data || data.length < 2) {
      return null;
    }

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const paddingY = 4;
    const usableHeight = height - paddingY * 2;

    const points: Point[] = data.map((val, idx) => ({
      x: (idx / (data.length - 1)) * width,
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

    return { svgPath: d, points };
  }, [data, dimensions]);

  const handleTouch = useCallback(
    (touchX: number) => {
      if (!chart || chart.points.length === 0 || dimensions.width <= 0) {
        return;
      }

      const clampedX = Math.max(0, Math.min(touchX, dimensions.width));

      const idx = Math.max(
        0,
        Math.min(
          data.length - 1,
          Math.round((clampedX / dimensions.width) * (data.length - 1)),
        ),
      );

      const pt = chart.points[idx];
      setActivePoint(pt);

      if (onScrub) {
        onScrub(data[idx]);
      }
    },
    [chart, data, dimensions.width, onScrub],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_, gestureState) => {
          return (
            Math.abs(gestureState.dx) > 6 &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.2
          );
        },
        onMoveShouldSetPanResponderCapture: (_, gestureState) => {
          return (
            Math.abs(gestureState.dx) > 6 &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.2
          );
        },
        onPanResponderGrant: (evt) => {
          handleTouch(evt.nativeEvent.locationX);
        },
        onPanResponderMove: (evt) => {
          handleTouch(evt.nativeEvent.locationX);
        },
        onPanResponderRelease: () => {
          setActivePoint(null);

          if (onScrubEnd) {
            onScrubEnd();
          }
        },
        onPanResponderTerminate: () => {
          setActivePoint(null);

          if (onScrubEnd) {
            onScrubEnd();
          }
        },
        onPanResponderTerminationRequest: () => true,
      }),
    [handleTouch, onScrubEnd],
  );

  return (
    <View
      onLayout={handleLayout}
      style={[styles.container, style]}
      {...panResponder.panHandlers}
    >
      {chart !== null ? (
        <Canvas style={{ width: dimensions.width, height: dimensions.height }}>
          <Path
            path={chart.svgPath}
            style="stroke"
            strokeWidth={strokeWidth}
            color={color}
            strokeCap="round"
            strokeJoin="round"
          />
          {activePoint !== null ? (
            <>
              <Circle
                cx={activePoint.x}
                cy={activePoint.y}
                r={5}
                color="#FFFFFF"
              />
              <Circle
                cx={activePoint.x}
                cy={activePoint.y}
                r={2}
                color="#1A1A1A"
              />
            </>
          ) : null}
        </Canvas>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: 36,
    justifyContent: "center",
    alignSelf: "stretch",
  },
});
