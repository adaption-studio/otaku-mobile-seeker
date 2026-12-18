import { memo } from 'react';
import { StyleSheet } from 'react-native';
import { LiquidGlassView } from 'react-native-liquid-glassmorphism';

import type { AppLiquidGlassProps } from './AppLiquidGlass.types';

/**
 * Smoked optical Liquid Glass surface for Android (AGSL shader pipeline) and fallback platforms.
 *
 * Wraps `children` directly inside `<LiquidGlassView>` so Android's `SharedBackdrop` capture
 * excludes the foreground icon/label from the backdrop bitmap (preventing white self-refraction
 * and mirrored text artefacts), while `dim` + dark obsidian `tintColor` keep the glass dark and
 * translucent over `#0E0E10` screens with crisp specular rim highlights.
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
      blurRadius={8}
      refraction
      thickness={0.55}
      ior={1.45}
      edgeReflectionStrength={0.22}
      rim
      specular
      specularSharpness={2.4}
      saturation={1.08}
      legibilityFloor={0}
      dim={active ? 0.22 : 0.3}
      tintColor={active ? 'rgba(24, 24, 30, 0.44)' : 'rgba(16, 16, 20, 0.36)'}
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
