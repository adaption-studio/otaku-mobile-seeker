import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LiquidGlassView } from 'react-native-liquid-glassmorphism';

import type { AppLiquidGlassProps } from './AppLiquidGlass.types';

/**
 * Flat-face clear optical Liquid Glass surface for Android (AGSL shader pipeline) and fallback platforms.
 * Intentionally avoids CSS background fills and borders so the native shader rim, refraction,
 * and tight specular bevel render cleanly without a 3D balloon silhouette.
 */
export const AppLiquidGlass = memo(function AppLiquidGlass({
  borderRadius,
  active = false,
  interactive = true,
  style,
  children,
}: AppLiquidGlassProps) {
  return (
    <View style={[styles.container, style]}>
      <LiquidGlassView
        variant="clear"
        blurRadius={2.5}
        refraction
        thickness={0.9}
        ior={1.52}
        edgeReflectionStrength={0.6}
        rim
        specular
        specularSharpness={2.8}
        saturation={1.12}
        legibilityFloor={0.14}
        tintColor={active ? 'rgba(255, 255, 255, 0.04)' : 'rgba(255, 255, 255, 0.02)'}
        interactive={interactive}
        tilt={false}
        borderRadius={borderRadius}
        style={StyleSheet.absoluteFill}
      />

      {children}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
