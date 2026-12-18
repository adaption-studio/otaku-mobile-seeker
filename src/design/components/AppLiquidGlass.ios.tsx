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
 * Native Liquid Glass surface for iOS:
 * - iOS 26+: uses `@expo/ui/swift-ui` `glassEffect` (`UIGlassEffect` / SwiftUI Liquid Glass) inside a leaf `<Host>` backdrop.
 * - iOS 15–25: falls back cleanly to translucent optical glass via `LiquidGlassView`.
 */
export const AppLiquidGlass = memo(function AppLiquidGlass({
  borderRadius,
  capsule: _capsule = true,
  active = false,
  interactive = true,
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
    <View style={[styles.container, style]}>
      <LiquidGlassView
        variant="clear"
        intensity={38}
        rim
        specular
        interactive={interactive}
        borderRadius={borderRadius}
        tintColor={active ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.025)'}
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
