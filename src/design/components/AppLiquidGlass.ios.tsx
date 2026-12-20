import { Host, HStack, Spacer } from '@expo/ui/swift-ui';
import { frame, glassEffect } from '@expo/ui/swift-ui/modifiers';
import { memo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { LiquidGlassView } from 'react-native-liquid-glassmorphism';

import type { AppLiquidGlassProps } from './AppLiquidGlass.types';

const IOS_MAJOR_VERSION = Number.parseInt(String(Platform.Version), 10);

const SUPPORTS_SWIFTUI_LIQUID_GLASS =
  Number.isFinite(IOS_MAJOR_VERSION) && IOS_MAJOR_VERSION >= 26;

/**
 * Clean translucent glass surface for iOS:
 * - iOS 26+: uses `@expo/ui/swift-ui` `glassEffect` (`UIGlassEffect`).
 * - iOS 15–25: flat translucent frosted glass via `LiquidGlassView` with hairline edge.
 */
export const AppLiquidGlass = memo(function AppLiquidGlass({
  borderRadius,
  capsule: _capsule = true,
  active = false,
  interactive = false,
  style,
  children,
}: AppLiquidGlassProps) {
  if (SUPPORTS_SWIFTUI_LIQUID_GLASS) {
    return (
      <View style={[styles.container, { borderRadius }, style]}>
        <Host
          style={StyleSheet.absoluteFill}
          colorScheme="dark"
          pointerEvents="none"
        >
          <HStack
            modifiers={[
              frame({ maxWidth: 999, maxHeight: 999 }),
              glassEffect({
                glass: {
                  variant: 'clear',
                  interactive,
                },
                cornerRadius: borderRadius,
              }),
            ]}
          >
            <Spacer />
          </HStack>
        </Host>

        {children}
      </View>
    );
  }

  return (
    <LiquidGlassView
      variant="clear"
      accessibilityMode="forceGlass"
      intensity={20}
      rim={false}
      specular={false}
      dim={0}
      interactive={false}
      borderRadius={borderRadius}
      tintColor={active ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 255, 255, 0.015)'}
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
