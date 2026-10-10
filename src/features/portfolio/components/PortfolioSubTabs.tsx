import { memo, useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "@/design/components/AppText";
import { palette } from "@/design/foundations/colors";
import { Fonts } from "@/design/foundations/fonts";
import type { PortfolioTab } from "@/features/portfolio/domain/portfolioTypes";

type PortfolioSubTabsProps = {
  activeTab: PortfolioTab;
  onSelectTab: (tab: PortfolioTab) => void;
};

const TOKENS_WIDTH = 52;

const COLLECTIBLES_WIDTH = 90;

const TAB_GAP = 16;

export const PortfolioSubTabs = memo(function PortfolioSubTabs({
  activeTab,
  onSelectTab,
}: PortfolioSubTabsProps) {
  const isTokens = activeTab === "tokens";
  const progress = useSharedValue(isTokens ? 0 : 1);

  useEffect(() => {
    progress.value = withTiming(activeTab === "tokens" ? 0 : 1, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [activeTab, progress]);

  const tokensStyle = useAnimatedStyle(() => {
    const opacity = interpolate(progress.value, [0, 1], [1, 0.4]);

    return {
      opacity,
    };
  });

  const collectiblesStyle = useAnimatedStyle(() => {
    const opacity = interpolate(progress.value, [0, 1], [0.4, 1]);

    return {
      opacity,
    };
  });

  const indicatorStyle = useAnimatedStyle(() => {
    const translateX = interpolate(
      progress.value,
      [0, 1],
      [0, TOKENS_WIDTH + TAB_GAP],
    );

    const width = interpolate(
      progress.value,
      [0, 1],
      [TOKENS_WIDTH, COLLECTIBLES_WIDTH],
    );

    return {
      transform: [{ translateX }],
      width,
    };
  });

  return (
    <View style={styles.container}>
      <View style={styles.tabsRow}>
        {/* Tokens Tab (Figma node 442:1408) */}
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: isTokens }}
          onPress={() => onSelectTab("tokens")}
          hitSlop={8}
          style={styles.tabItem}
        >
          <Animated.View style={tokensStyle}>
            <AppText style={styles.tabLabel}>Tokens</AppText>
          </Animated.View>
        </Pressable>

        {/* Collectibles Tab (Figma node 442:1409) */}
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: !isTokens }}
          onPress={() => onSelectTab("collectibles")}
          hitSlop={8}
          style={styles.tabItem}
        >
          <Animated.View style={collectiblesStyle}>
            <AppText style={styles.tabLabel}>Collectibles</AppText>
          </Animated.View>
        </Pressable>
      </View>

      {/* Smooth animated indicator bar */}
      <View style={styles.indicatorTrack}>
        <Animated.View style={[styles.indicator, indicatorStyle]} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginTop: 22,
    marginBottom: 14,
  },
  tabsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: TAB_GAP,
  },
  tabItem: {
    paddingVertical: 4,
  },
  tabLabel: {
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 18,
    color: palette.white,
  },
  indicatorTrack: {
    marginTop: 4,
    height: 2,
    width: TOKENS_WIDTH + TAB_GAP + COLLECTIBLES_WIDTH,
  },
  indicator: {
    height: 2,
    borderRadius: 1,
    backgroundColor: palette.white,
  },
});
