import { memo, useEffect } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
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

const COLLECTIBLES_WIDTH = 86;

const PERPS_WIDTH = 44;

const PREDICTIONS_WIDTH = 84;

const TAB_GAP = 16;

function tabToIndex(tab: PortfolioTab): number {
  if (tab === "tokens") return 0;

  if (tab === "collectibles") return 1;

  if (tab === "perps") return 2;

  return 3;
}

export const PortfolioSubTabs = memo(function PortfolioSubTabs({
  activeTab,
  onSelectTab,
}: PortfolioSubTabsProps) {
  const progress = useSharedValue(tabToIndex(activeTab));

  useEffect(() => {
    progress.value = withTiming(tabToIndex(activeTab), {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [activeTab, progress]);

  const tokensStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2, 3], [1, 0.4, 0.4, 0.4]),
  }));

  const collectiblesStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2, 3], [0.4, 1, 0.4, 0.4]),
  }));

  const perpsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2, 3], [0.4, 0.4, 1, 0.4]),
  }));

  const predictionsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2, 3], [0.4, 0.4, 0.4, 1]),
  }));

  const indicatorStyle = useAnimatedStyle(() => {
    const x1 = TOKENS_WIDTH + TAB_GAP;
    const x2 = x1 + COLLECTIBLES_WIDTH + TAB_GAP;
    const x3 = x2 + PERPS_WIDTH + TAB_GAP;

    const translateX = interpolate(progress.value, [0, 1, 2, 3], [0, x1, x2, x3]);

    const width = interpolate(
      progress.value,
      [0, 1, 2, 3],
      [TOKENS_WIDTH, COLLECTIBLES_WIDTH, PERPS_WIDTH, PREDICTIONS_WIDTH],
    );

    return {
      transform: [{ translateX }],
      width,
    };
  });

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.container}
    >
      <View>
        <View style={styles.tabsRow}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "tokens" }}
            onPress={() => onSelectTab("tokens")}
            hitSlop={8}
            style={styles.tabItem}
          >
            <Animated.View style={tokensStyle}>
              <AppText style={styles.tabLabel}>Tokens</AppText>
            </Animated.View>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "collectibles" }}
            onPress={() => onSelectTab("collectibles")}
            hitSlop={8}
            style={styles.tabItem}
          >
            <Animated.View style={collectiblesStyle}>
              <AppText style={styles.tabLabel}>Collectibles</AppText>
            </Animated.View>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "perps" }}
            onPress={() => onSelectTab("perps")}
            hitSlop={8}
            style={styles.tabItem}
          >
            <Animated.View style={perpsStyle}>
              <AppText style={styles.tabLabel}>Perps</AppText>
            </Animated.View>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "predictions" }}
            onPress={() => onSelectTab("predictions")}
            hitSlop={8}
            style={styles.tabItem}
          >
            <Animated.View style={predictionsStyle}>
              <AppText style={styles.tabLabel}>Predictions</AppText>
            </Animated.View>
          </Pressable>
        </View>

        <View style={styles.indicatorTrack}>
          <Animated.View style={[styles.indicator, indicatorStyle]} />
        </View>
      </View>
    </ScrollView>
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
    width:
      TOKENS_WIDTH +
      COLLECTIBLES_WIDTH +
      PERPS_WIDTH +
      PREDICTIONS_WIDTH +
      TAB_GAP * 3,
  },
  indicator: {
    height: 2,
    borderRadius: 1,
    backgroundColor: palette.white,
  },
});
