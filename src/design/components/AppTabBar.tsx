import { Image, type ImageProps } from 'expo-image';
import type { TabTriggerSlotProps } from 'expo-router/ui';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LiquidGlassAndroidView } from 'react-native-android-liquid-glass';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';

const BAR_WIDTH = 370;

const BAR_HEIGHT = 74;

const ITEM_HEIGHT = 54;

const ITEM_CIRCLE = 54;

const AVATAR_ACTIVE_SIZE = 42;

/** Exact active pill widths from Figma component set 452:457 & 674:1350 variants. */
const WIDE_WIDTHS = {
  Home: 115,
  Agent: 118,
  Find: 98,
  Wallet: 127,
  Profile: 127,
} as const;

type ActivePillLabel = keyof typeof WIDE_WIDTHS;

function isActivePillLabel(value: string): value is ActivePillLabel {
  return value in WIDE_WIDTHS;
}

/**
 * Bottom tab bar container.
 *
 * Each tab button is an independent floating island. The container is completely
 * transparent with pointerEvents="box-none" and does NOT render a grouping visual
 * component, allowing underlying screen content to show through between tabs.
 */
export function AppTabBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[styles.bar, { bottom: Math.max(insets.bottom, Spacing.three) }]}>
      <View pointerEvents="box-none" style={styles.row}>
        {children}
      </View>
    </View>
  );
}

type AppTabButtonProps = TabTriggerSlotProps & {
  label: string;
  source: ImageProps['source'];
  avatar?: boolean;
};

/**
 * A tab button matching Figma specifications:
 * - Active pill (Home: 115, Agent: 118, Find: 98, Wallet: 127): 54h floating liquid glass pill.
 * - Inactive icon circle: 54x54 floating liquid glass circle with 24x24 icon at 70% opacity white.
 * - Profile/Wallet avatar: 54x54 floating circle when inactive, 127x54 pill (42x42 avatar + text) when active.
 */
export function AppTabButton({
  label,
  source,
  avatar = false,
  isFocused,
  ...rest
}: AppTabButtonProps) {
  const wideWidth = isActivePillLabel(label) ? WIDE_WIDTHS[label] : ITEM_CIRCLE;

  if (avatar) {
    if (isFocused) {
      // Active Profile/Wallet pill (Figma node 674:1350)
      return (
        <Pressable
          {...rest}
          accessibilityRole="tab"
          accessibilityState={{ selected: true }}
          style={({ pressed }) => [
            styles.pressableItem,
            pressed && styles.pressed,
          ]}>
          <LiquidGlassAndroidView
            pointerEvents="none"
            preset="compactControl"
            cornerRadius={Radius.pill}
            style={[styles.triggerAvatarWide, { width: wideWidth }]}>
            <Image
              source={source}
              style={styles.avatarActive}
              contentFit="cover"
            />
            <AppText style={styles.label}>{label}</AppText>
          </LiquidGlassAndroidView>
        </Pressable>
      );
    }

    // Inactive Avatar circle (Figma nodes 452:458, 452:524)
    return (
      <Pressable
        {...rest}
        accessibilityRole="tab"
        accessibilityState={{ selected: false }}
        style={({ pressed }) => [
          styles.pressableItem,
          styles.triggerAvatarCircle,
          pressed && styles.pressed,
        ]}>
        <Image
          source={source}
          style={styles.avatarInactive}
          contentFit="cover"
        />
      </Pressable>
    );
  }

  if (isFocused) {
    // Active Tab pill (Home, Agent, Find)
    return (
      <Pressable
        {...rest}
        accessibilityRole="tab"
        accessibilityState={{ selected: true }}
        style={({ pressed }) => [
          styles.pressableItem,
          pressed && styles.pressed,
        ]}>
        <LiquidGlassAndroidView
          pointerEvents="none"
          preset="compactControl"
          cornerRadius={Radius.pill}
          style={[styles.triggerWide, { width: wideWidth }]}>
          <Image
            source={source}
            style={styles.icon}
            contentFit="contain"
            tintColor={palette.white}
          />
          <AppText style={styles.label}>{label}</AppText>
        </LiquidGlassAndroidView>
      </Pressable>
    );
  }

  // Inactive Tab circle (Home, Agent, Find)
  return (
    <Pressable
      {...rest}
      accessibilityRole="tab"
      accessibilityState={{ selected: false }}
      style={({ pressed }) => [
        styles.pressableItem,
        pressed && styles.pressed,
      ]}>
      <LiquidGlassAndroidView
        pointerEvents="none"
        preset="compactControl"
        cornerRadius={Radius.pill}
        style={styles.triggerCircle}>
        <Image
          source={source}
          style={styles.icon}
          contentFit="contain"
          tintColor="rgba(255, 255, 255, 0.70)"
        />
      </LiquidGlassAndroidView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    alignSelf: 'center',
    width: BAR_WIDTH,
    maxWidth: '94%',
    height: BAR_HEIGHT,
    paddingTop: 10,
    paddingBottom: 10,
    paddingLeft: 32,
    paddingRight: 31,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pressableItem: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerWide: {
    height: ITEM_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 15,
    paddingBottom: 15,
    paddingLeft: 15,
    paddingRight: 16,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  triggerCircle: {
    width: ITEM_CIRCLE,
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  triggerAvatarWide: {
    height: ITEM_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 2,
    paddingTop: 6,
    paddingBottom: 6,
    paddingLeft: 6,
    paddingRight: 17,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  triggerAvatarCircle: {
    width: ITEM_CIRCLE,
    height: ITEM_HEIGHT,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  icon: {
    width: 24,
    height: 24,
  },
  avatarActive: {
    width: AVATAR_ACTIVE_SIZE,
    height: AVATAR_ACTIVE_SIZE,
    borderRadius: Radius.pill,
  },
  avatarInactive: {
    width: ITEM_CIRCLE,
    height: ITEM_HEIGHT,
    borderRadius: Radius.pill,
  },
  label: {
    fontFamily: Fonts.semibold,
    fontSize: 18,
    lineHeight: 23,
    color: palette.white,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
