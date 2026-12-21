import { memo, useCallback, useEffect } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { PerpDetailTab } from '../domain/perpTypes';

type PerpDetailTabsProps = {
  readonly activeTab: PerpDetailTab;
  readonly onSelectTab: (tab: PerpDetailTab) => void;
};

type TabIndex = 0 | 1 | 2 | 3;

const TAB_GAP = 22;

// Fallback metrics before onLayout fires; replaced immediately by measured tab bounds.
const INITIAL_TAB_X: readonly [number, number, number, number] = [0, 62, 166, 238];

const INITIAL_TAB_WIDTH: readonly [number, number, number, number] = [40, 82, 50, 50];

function tabToIndex(tab: PerpDetailTab): TabIndex {
  if (tab === 'chart') {
    return 0;
  }

  if (tab === 'orderbook') {
    return 1;
  }

  if (tab === 'transactions') {
    return 2;
  }

  return 3;
}

export const PerpDetailTabs = memo(function PerpDetailTabs({
  activeTab,
  onSelectTab,
}: PerpDetailTabsProps) {
  const progress = useSharedValue<number>(tabToIndex(activeTab));
  const tabX = useSharedValue<number[]>([...INITIAL_TAB_X]);
  const tabWidth = useSharedValue<number[]>([...INITIAL_TAB_WIDTH]);

  useEffect(() => {
    progress.value = withTiming(tabToIndex(activeTab), {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
  }, [activeTab, progress]);

  const handleTabLayout = useCallback(
    (index: TabIndex) => (event: LayoutChangeEvent) => {
      const { x, width } = event.nativeEvent.layout;
      const nextX = [...tabX.value];
      const nextWidth = [...tabWidth.value];

      nextX[index] = x;
      nextWidth[index] = width;
      tabX.value = nextX;
      tabWidth.value = nextWidth;
    },
    [tabWidth, tabX],
  );

  const chartStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2, 3], [1, 0.45, 0.45, 0.45]),
  }));

  const orderbookStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2, 3], [0.45, 1, 0.45, 0.45]),
  }));

  const tradesStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2, 3], [0.45, 0.45, 1, 0.45]),
  }));

  const detailsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2, 3], [0.45, 0.45, 0.45, 1]),
  }));

  const indicatorStyle = useAnimatedStyle(() => {
    const xs = tabX.value;
    const widths = tabWidth.value;

    const translateX = interpolate(
      progress.value,
      [0, 1, 2, 3],
      [xs[0] ?? 0, xs[1] ?? 62, xs[2] ?? 166, xs[3] ?? 238],
    );

    const width = interpolate(
      progress.value,
      [0, 1, 2, 3],
      [widths[0] ?? 40, widths[1] ?? 82, widths[2] ?? 50, widths[3] ?? 50],
    );

    return {
      transform: [{ translateX }],
      width,
    };
  });

  return (
    <View style={styles.container}>
      <View style={styles.tabsRow}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'chart' }}
          onPress={() => onSelectTab('chart')}
          onLayout={handleTabLayout(0)}
          hitSlop={8}
          style={({ pressed }) => [styles.tabItem, pressed && styles.scalePressed]}
        >
          <Animated.View style={chartStyle}>
            <AppText numberOfLines={1} style={styles.tabLabel}>
              Chart
            </AppText>
          </Animated.View>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'orderbook' }}
          onPress={() => onSelectTab('orderbook')}
          onLayout={handleTabLayout(1)}
          hitSlop={8}
          style={({ pressed }) => [styles.tabItem, pressed && styles.scalePressed]}
        >
          <Animated.View style={orderbookStyle}>
            <AppText numberOfLines={1} style={styles.tabLabel}>
              Order Book
            </AppText>
          </Animated.View>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'transactions' }}
          onPress={() => onSelectTab('transactions')}
          onLayout={handleTabLayout(2)}
          hitSlop={8}
          style={({ pressed }) => [styles.tabItem, pressed && styles.scalePressed]}
        >
          <Animated.View style={tradesStyle}>
            <AppText numberOfLines={1} style={styles.tabLabel}>
              Trades
            </AppText>
          </Animated.View>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'details' }}
          onPress={() => onSelectTab('details')}
          onLayout={handleTabLayout(3)}
          hitSlop={8}
          style={({ pressed }) => [styles.tabItem, pressed && styles.scalePressed]}
        >
          <Animated.View style={detailsStyle}>
            <AppText numberOfLines={1} style={styles.tabLabel}>
              Details
            </AppText>
          </Animated.View>
        </Pressable>
      </View>

      <View style={styles.track}>
        <Animated.View style={[styles.indicator, indicatorStyle]} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 18,
    marginTop: 6,
    marginBottom: 12,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TAB_GAP,
  },
  tabItem: {
    flexShrink: 0,
    minHeight: 38,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingBottom: 6,
  },
  scalePressed: {
    transform: [{ scale: 0.96 }],
  },
  tabLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14.5,
    lineHeight: 20,
    color: palette.white,
  },
  track: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    left: 0,
    top: -1,
    height: 2,
    borderRadius: 1,
    backgroundColor: palette.white,
  },
});
