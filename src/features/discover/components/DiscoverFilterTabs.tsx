import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { DiscoverTab } from '../domain/discoverTypes';

type TabOption = {
  key: DiscoverTab;
  label: string;
};

const TABS: TabOption[] = [
  { key: 'trending', label: 'Trending' },
  { key: 'top_gainers', label: 'Top gainers' },
  { key: 'volume', label: 'Volume' },
  { key: 'new', label: 'New' },
];

type DiscoverFilterTabsProps = {
  activeTab: DiscoverTab;
  onSelectTab: (tab: DiscoverTab) => void;
};

export const DiscoverFilterTabs = memo(function DiscoverFilterTabs({
  activeTab,
  onSelectTab,
}: DiscoverFilterTabsProps) {
  return (
    <View style={styles.container}>
      {TABS.map((tab) => {
        const isActive = tab.key === activeTab;

        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={tab.label}
            onPress={() => onSelectTab(tab.key)}
            hitSlop={8}
            style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
          >
            <AppText style={[styles.tabText, isActive ? styles.activeText : styles.inactiveText]}>
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 31,
  },
  tabItem: {
    paddingVertical: 4,
  },
  tabText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 18,
  },
  activeText: {
    color: '#FFFFFF',
  },
  inactiveText: {
    color: 'rgba(255, 255, 255, 0.40)',
  },
  pressed: {
    opacity: 0.7,
  },
});
