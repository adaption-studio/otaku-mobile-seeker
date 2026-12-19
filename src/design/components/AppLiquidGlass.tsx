import { memo } from 'react';
import { StyleSheet } from 'react-native';
import { LiquidGlassView } from 'react-native-liquid-glassmorphism';

import type { AppLiquidGlassProps } from './AppLiquidGlass.types';

/**
 * Crystal-clear optical Liquid Glass surface for Android (AGSL refractive-lens pipeline) and fallback platforms.
 *
 * Wraps `children` directly inside `<LiquidGlassView>` so `SharedBackdrop` excludes foreground chrome
 * from the captured backdrop while preserving ~94% centre transmission (`CLEAR_BLUR_SCALE` via low `intensity`,
 * zero `dim`, zero dark tint, strong edge refraction/magnification, and directional dual-lobe specular bevels).
 */
export const AppLiquidGlass = memo(function AppLiquidGlass({
  borderRadius,
  active = false,
  interactive = true,
  style,
  children,
}: AppLiquidGlassProps) {
  return (
    <LiquidGlassView
      variant="clear"
      accessibilityMode="forceGlass"
      intensity={20}
      refraction
      thickness={1.15}
      ior={1.52}
      magnification={1.04}
      edgeReflectionStrength={0.38}
      rim
      specular
      specularSharpness={1.8}
      saturation={1.15}
      brightness={1.04}
      legibilityFloor={0}
      dim={0}
      tintColor={active ? 'rgba(255, 255, 255, 0.045)' : 'rgba(255, 255, 255, 0.015)'}
      interactive={interactive}
      tilt={false}
      borderRadius={borderRadius}
      style={[styles.container, style]}
    >
      {children}
    </LiquidGlassView>
  );
});

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
