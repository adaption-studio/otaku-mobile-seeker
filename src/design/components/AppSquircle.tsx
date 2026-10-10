import type { ReactNode } from 'react';
import type { ColorValue, LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import { SquircleView } from 'expo-squircle-view';

export type AppSquircleProps = {
  borderRadius?: number;
  backgroundColor?: ColorValue;
  borderSmoothing?: number;
  cornerSmoothing?: number;
  preserveSmoothing?: boolean;
  borderWidth?: number;
  borderColor?: ColorValue;
  style?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
  children?: ReactNode;
};

export function AppSquircle({
  borderRadius = 24,
  backgroundColor = '#202020',
  borderSmoothing,
  cornerSmoothing,
  preserveSmoothing = false,
  borderWidth,
  borderColor,
  style,
  onLayout,
  children,
}: AppSquircleProps) {
  const resolvedSmoothing = cornerSmoothing !== undefined
    ? cornerSmoothing
    : borderSmoothing !== undefined
      ? Math.round(borderSmoothing * 100)
      : 100;

  return (
    <SquircleView
      borderRadius={borderRadius}
      backgroundColor={backgroundColor}
      cornerSmoothing={resolvedSmoothing}
      preserveSmoothing={preserveSmoothing}
      borderWidth={borderWidth}
      borderColor={borderColor}
      style={style}
      onLayout={onLayout}
    >
      {children}
    </SquircleView>
  );
}

export { SquircleView };

