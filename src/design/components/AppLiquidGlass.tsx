import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LiquidGlassView } from 'react-native-liquid-glassmorphism';

import type { AppLiquidGlassProps } from './AppLiquidGlass.types';

/**
 * Clean, flat, undistorted translucent frosted glass surface for Android and fallback platforms.
 *
 * Wraps `children` inside `<LiquidGlassView>` so foreground icons/labels are excluded from
 * `SharedBackdrop`, while keeping the pane optically flat (`thickness={0}`, `refraction={false}`,
 * `edgeReflectionStrength={0}`, `specular={false}`, `rim={false}`) so underlying rows diffuse
 * smoothly without 3D dome shading or lens distortion.
 */
export const AppLiquidGlass = memo(function AppLiquidGlass({
  borderRadius,
  active = false,
  style,
  children,
}: AppLiquidGlassProps) {
  return (
    <LiquidGlassView
      variant="clear"
      accessibilityMode="forceGlass"
      blurRadius={5}
      thickness={0}
      refraction={false}
      magnification={1}
      edgeReflectionStrength={0}
      rim={false}
      specular={false}
      saturation={1.18}
      brightness={1.04}
      legibilityFloor={0}
      dim={0}
      tintColor={active ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 255, 255, 0.015)'}
      interactive={false}
      tilt={false}
      borderRadius={borderRadius}
      style={[styles.container, style]}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.hairlineRing,
          { borderRadius },
          active ? styles.borderActive : styles.borderInactive,
        ]}
      />
      {children}
    </LiquidGlassView>
  );
});

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  hairlineRing: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  borderActive: {
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  borderInactive: {
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
});
