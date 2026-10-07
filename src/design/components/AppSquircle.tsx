import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

const hasSkia = 'SkiaApi' in globalThis;

type AppSquircleProps = {
  borderRadius?: number;
  backgroundColor?: string;
  borderSmoothing?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

let SquircleComponent: React.ComponentType<{
  borderRadius?: number;
  backgroundColor?: string;
  borderSmoothing?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}> | null = null;

if (hasSkia) {
  try {
    SquircleComponent = require('react-native-squircle').default;
  } catch {
    SquircleComponent = null;
  }
}

export function AppSquircle({
  borderRadius = 24,
  backgroundColor = 'transparent',
  borderSmoothing = 1,
  style,
  children,
}: AppSquircleProps) {
  if (SquircleComponent !== null) {
    const Component = SquircleComponent;

    return (
      <Component
        borderRadius={borderRadius}
        backgroundColor={backgroundColor}
        borderSmoothing={borderSmoothing}
        style={style}>
        {children}
      </Component>
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        {
          borderRadius,
          backgroundColor,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    overflow: 'hidden',
  },
});
