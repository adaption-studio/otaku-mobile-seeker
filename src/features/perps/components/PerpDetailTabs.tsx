import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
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

const ORDERBOOK_WIDTH = 78;

const TRANSACTIONS_WIDTH = 90;

const DETAILS_WIDTH = 50;

const TAB_GAP = 22;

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

  useEffect(() => {
    progress.value = withTiming(tabToIndex(activeTab), {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
  }, [activeTab, progress]);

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
    const x1 = ORDERBOOK_WIDTH + TAB_GAP;
    const x2 = x1 + TRANSACTIONS_WIDTH + TAB_GAP;
    const translateX = interpolate(progress.value, [0, 1, 2], [0, x1, x2]);

    const width = interpolate(
      progress.value,
      [0, 1, 2],
      [ORDERBOOK_WIDTH, TRANSACTIONS_WIDTH, DETAILS_WIDTH],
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
          accessibilityState={{ selected: activeTab === 'orderbook' }}
          onPress={() => onSelectTab('orderbook')}
          hitSlop={8}
          style={[styles.tabItem, { width: ORDERBOOK_WIDTH }]}
        >
          <Animated.View style={orderbookStyle}>
            <AppText style={styles.tabLabel}>Order Book</AppText>
          </Animated.View>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'transactions' }}
          onPress={() => onSelectTab('transactions')}
          hitSlop={8}
          style={[styles.tabItem, { width: TRANSACTIONS_WIDTH }]}
        >
          <Animated.View style={transactionsStyle}>
            <AppText style={styles.tabLabel}>Transactions</AppText>
          </Animated.View>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'details' }}
          onPress={() => onSelectTab('details')}
          hitSlop={8}
          style={[styles.tabItem, { width: DETAILS_WIDTH }]}
        >
          <Animated.View style={detailsStyle}>
            <AppText style={styles.tabLabel}>Details</AppText>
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
    alignItems: 'flex-start',
  },
  tabLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14.5,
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
