import { Image, type ImageProps } from "expo-image";
import type { TabTriggerSlotProps } from "expo-router/ui";
import { memo, useEffect, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { LiquidGlassView } from "react-native-liquid-glassmorphism";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/design/components/AppText";
import { palette } from "@/design/foundations/colors";
import { Fonts } from "@/design/foundations/fonts";
import { Radius } from "@/design/foundations/radius";
import { Spacing } from "@/design/foundations/spacing";

const AnimatedLiquidGlass = Animated.createAnimatedComponent(LiquidGlassView);

export const BAR_WIDTH = 370;

const BAR_HEIGHT = 74;

const ITEM_HEIGHT = 54;

const ITEM_CIRCLE = 54;

const AVATAR_ACTIVE_SIZE = 42;

const MIN_PILL_WIDTH = 104;

const MAX_PILL_WIDTH = 148;

const CHAR_WIDTH_ESTIMATE = 10.5;

/** Exact active pill widths for English Figma variants; localized labels scale dynamically. */
const WIDE_WIDTHS = {
  Home: 115,
  Agent: 118,
  Discover: 128,
  Find: 98,
  Profile: 127,
  Wallet: 127,
} as const;

type ActivePillLabel = keyof typeof WIDE_WIDTHS;

function isActivePillLabel(value: string): value is ActivePillLabel {
  return value in WIDE_WIDTHS;
}

function resolveActivePillWidth(label: string, avatar: boolean): number {
  if (isActivePillLabel(label)) {
    return WIDE_WIDTHS[label];
  }

  const baseChrome = avatar ? 76 : 64;
  const estimated = baseChrome + Math.ceil(label.trim().length * CHAR_WIDTH_ESTIMATE);

  return Math.min(MAX_PILL_WIDTH, Math.max(MIN_PILL_WIDTH, estimated));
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
      style={[styles.bar, { bottom: Math.max(insets.bottom, Spacing.three) }]}
    >
      <View pointerEvents="box-none" style={styles.row}>
        {children}
      </View>
    </View>
  );
}

type AppTabButtonProps = TabTriggerSlotProps & {
  label: string;
  source: ImageProps["source"];
  avatar?: boolean;
};

/**
 * A tab button matching Figma specifications using the exact liquid-glassmorphism
 * recipe from the NFT badge (variant="clear", rim={false}, specular={false}, blurRadius={16}),
 * with smooth Reanimated spring animations when switching tabs.
 */
export const AppTabButton = memo(function AppTabButton({
  label,
  source,
  avatar = false,
  isFocused = false,
  ...rest
}: AppTabButtonProps) {
  const wideWidth = resolveActivePillWidth(label, avatar);
  const progress = useSharedValue(isFocused ? 1 : 0);
  const targetWidth = useSharedValue(wideWidth);

  useEffect(() => {
    targetWidth.value = wideWidth;
  }, [targetWidth, wideWidth]);

  useEffect(() => {
    progress.value = withSpring(isFocused ? 1 : 0, {
      damping: 20,
      stiffness: 200,
      mass: 0.6,
    });
  }, [isFocused, progress]);

  const animatedWidthStyle = useAnimatedStyle(() => {
    const width = interpolate(progress.value, [0, 1], [ITEM_CIRCLE, targetWidth.value]);

    return {
      width,
    };
  });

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
          ]}
        >
          <AnimatedLiquidGlass
            variant="clear"
            intensity={45}
            blurRadius={16}
            rim={false}
            specular={false}
            borderRadius={27}
            tintColor="rgba(255, 255, 255, 0.15)"
            interactive
            style={[styles.triggerAvatarWide, animatedWidthStyle]}
          >
            <Image
              source={source}
              style={styles.avatarActive}
              contentFit="cover"
            />
            <AppText
              style={styles.label}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
            >
              {label}
            </AppText>
          </AnimatedLiquidGlass>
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
        ]}
      >
        <Image
          source={source}
          style={styles.avatarInactive}
          contentFit="cover"
        />
      </Pressable>
    );
  }

  if (isFocused) {
    // Active Tab pill (Home, Agent, Discover)
    return (
      <Pressable
        {...rest}
        accessibilityRole="tab"
        accessibilityState={{ selected: true }}
        style={({ pressed }) => [
          styles.pressableItem,
          pressed && styles.pressed,
        ]}
      >
        <AnimatedLiquidGlass
          variant="clear"
          intensity={45}
          blurRadius={16}
          rim={false}
          specular={false}
          borderRadius={27}
          tintColor="rgba(255, 255, 255, 0.15)"
          interactive
          style={[styles.triggerWide, animatedWidthStyle]}
        >
          <Image
            source={source}
            style={styles.icon}
            contentFit="contain"
            tintColor={palette.white}
          />
          <AppText
            style={styles.label}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
          >
            {label}
          </AppText>
        </AnimatedLiquidGlass>
      </Pressable>
    );
  }

  // Inactive Tab circle (Home, Agent, Discover)
  return (
    <Pressable
      {...rest}
      accessibilityRole="tab"
      accessibilityState={{ selected: false }}
      style={({ pressed }) => [styles.pressableItem, pressed && styles.pressed]}
    >
      <AnimatedLiquidGlass
        variant="clear"
        intensity={45}
        blurRadius={16}
        rim={false}
        specular={false}
        borderRadius={27}
        tintColor="rgba(255, 255, 255, 0.10)"
        interactive
        style={[styles.triggerCircle, animatedWidthStyle]}
      >
        <Image
          source={source}
          style={styles.icon}
          contentFit="contain"
          tintColor="rgba(255, 255, 255, 0.70)"
        />
      </AnimatedLiquidGlass>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    alignSelf: "center",
    width: BAR_WIDTH,
    maxWidth: "94%",
    height: BAR_HEIGHT,
    paddingTop: 10,
    paddingBottom: 10,
    paddingLeft: 32,
    paddingRight: 31,
  },
  row: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pressableItem: {
    alignItems: "center",
    justifyContent: "center",
  },
  triggerWide: {
    height: ITEM_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 15,
    paddingBottom: 15,
    paddingLeft: 14,
    paddingRight: 14,
    borderRadius: Radius.pill,
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.20)",
  },
  triggerCircle: {
    width: ITEM_CIRCLE,
    height: ITEM_HEIGHT,
    borderRadius: Radius.pill,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
  },
  triggerAvatarWide: {
    height: ITEM_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingTop: 6,
    paddingBottom: 6,
    paddingLeft: 6,
    paddingRight: 14,
    borderRadius: Radius.pill,
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.20)",
  },
  triggerAvatarCircle: {
    width: ITEM_CIRCLE,
    height: ITEM_HEIGHT,
    borderRadius: Radius.pill,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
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
    fontSize: 17,
    lineHeight: 22,
    color: palette.white,
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
