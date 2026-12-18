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
  activeTab: PerpDetailTab;
  onSelectTab: (tab: PerpDetailTab) => void;
};

const TAB_GAP = 24;

// Fallback metrics before onLayout fires; replaced immediately by measured tab bounds.
const INITIAL_TAB_X: readonly [number, number, number] = [0, 108, 228];
const INITIAL_TAB_WIDTH: readonly [number, number, number] = [84, 96, 52];

function tabToIndex(tab: PerpDetailTab): number {
  if (tab === 'orderbook') {
    return 0;
  }

  if (tab === 'transactions') {
    return 1;
  }

  return 2;
}

export const PerpDetailTabs = memo(function PerpDetailTabs({
  activeTab,
  onSelectTab,
}: PerpDetailTabsProps) {
  const progress = useSharedValue(tabToIndex(activeTab));
  const tabX = useSharedValue<number[]>([...INITIAL_TAB_X]);
  const tabWidth = useSharedValue<number[]>([...INITIAL_TAB_WIDTH]);

  useEffect(() => {
    progress.value = withTiming(tabToIndex(activeTab), {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
  }, [activeTab, progress]);

  const handleTabLayout = useCallback(
    (index: 0 | 1 | 2) => (event: LayoutChangeEvent) => {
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

  const orderbookStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2], [1, 0.45, 0.45]),
  }));

  const transactionsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2], [0.45, 1, 0.45]),
  }));

  const detailsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1, 2], [0.45, 0.45, 1]),
  }));

  const indicatorStyle = useAnimatedStyle(() => {
    const xs = tabX.value;
    const widths = tabWidth.value;
    const translateX = interpolate(progress.value, [0, 1, 2], [xs[0], xs[1], xs[2]]);
    const width = interpolate(progress.value, [0, 1, 2], [widths[0], widths[1], widths[2]]);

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
          accessibilityState={{ selected: activeTab === 'orderbook' }}
          onPress={() => onSelectTab('orderbook')}
          onLayout={handleTabLayout(0)}
          hitSlop={8}
          style={styles.tabItem}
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
          onLayout={handleTabLayout(1)}
          hitSlop={8}
          style={styles.tabItem}
        >
          <Animated.View style={transactionsStyle}>
            <AppText numberOfLines={1} style={styles.tabLabel}>
              Transactions
            </AppText>
          </Animated.View>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'details' }}
          onPress={() => onSelectTab('details')}
          onLayout={handleTabLayout(2)}
          hitSlop={8}
          style={styles.tabItem}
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
    paddingHorizontal: 22,
    marginBottom: 14,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TAB_GAP,
    paddingBottom: 10,
  },
  tabItem: {
    flexShrink: 0,
    alignItems: 'flex-start',
  },
  tabLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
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
