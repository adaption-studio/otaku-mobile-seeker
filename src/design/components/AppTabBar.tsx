import { Image, type ImageProps } from 'expo-image';
import type { TabTriggerSlotProps } from 'expo-router/ui';
import { memo, useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppLiquidGlass } from '@/design/components/AppLiquidGlass';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';

export const BAR_WIDTH = 370;

const BAR_HEIGHT = 74;

const ITEM_HEIGHT = 54;

const ITEM_CIRCLE = 54;

const PILL_RADIUS = ITEM_HEIGHT / 2;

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
  source: ImageProps['source'];
  avatar?: boolean;
};

/**
 * Floating Liquid Glass tab button.
 * Uses a single persistent mounted tree across focused/unfocused states so switching
 * tabs never unmounts native glass surfaces and animates smoothly on the UI thread.
 */
export const AppTabButton = memo(function AppTabButton({
  label,
  source,
  avatar = false,
  isFocused = false,
  ref: _slotRef,
  href: _href,
  children: _children,
  ...pressableProps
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

  const animatedLabelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.35, 1], [0, 1]),
  }));

  if (avatar) {
    return (
      <Pressable
        {...pressableProps}
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        style={({ pressed }) => [styles.pressableItem, pressed && styles.pressed]}
      >
        <Animated.View style={[styles.pillShell, animatedWidthStyle]}>
          <AppLiquidGlass
            borderRadius={PILL_RADIUS}
            capsule
            active={isFocused}
            interactive
            style={isFocused ? styles.avatarPillInner : styles.avatarCircleInner}
          >
            <Image
              source={source}
              style={isFocused ? styles.avatarActive : styles.avatarInactive}
              contentFit="cover"
            />
            {isFocused ? (
              <Animated.View style={[styles.labelWrapper, animatedLabelStyle]}>
                <AppText
                  style={styles.label}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                >
                  {label}
                </AppText>
              </Animated.View>
            ) : null}
          </AppLiquidGlass>
        </Animated.View>
      </Pressable>
    );
  }

  return (
    <Pressable
      {...pressableProps}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.pressableItem, pressed && styles.pressed]}
    >
      <Animated.View style={[styles.pillShell, animatedWidthStyle]}>
        <AppLiquidGlass
          borderRadius={PILL_RADIUS}
          capsule
          active={isFocused}
          interactive
          style={isFocused ? styles.pillInner : styles.circleInner}
        >
          <Image
            source={source}
            style={styles.icon}
            contentFit="contain"
            cachePolicy="memory"
            tintColor={isFocused ? palette.white : 'rgba(255, 255, 255, 0.85)'}
          />
          {isFocused ? (
            <Animated.View style={[styles.labelWrapper, animatedLabelStyle]}>
              <AppText
                style={styles.label}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
              >
                {label}
              </AppText>
            </Animated.View>
          ) : null}
        </AppLiquidGlass>
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    zIndex: 20,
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
  pillShell: {
    height: ITEM_HEIGHT,
    overflow: 'visible',
  },
  pillInner: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  circleInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPillInner: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingLeft: 6,
    paddingRight: 14,
  },
  avatarCircleInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 24,
    height: 24,
  },
  avatarActive: {
    width: AVATAR_ACTIVE_SIZE,
    height: AVATAR_ACTIVE_SIZE,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  avatarInactive: {
    width: ITEM_CIRCLE,
    height: ITEM_HEIGHT,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  labelWrapper: {
    flexShrink: 1,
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
