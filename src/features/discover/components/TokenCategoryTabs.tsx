import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { DiscoverTab } from '../domain/discoverTypes';

type TokenTabOption = {
  id: DiscoverTab;
  label: string;
};

const TOKEN_TABS: readonly TokenTabOption[] = [
  { id: 'trending', label: 'Trending' },
  { id: 'volume', label: 'Volume' },
  { id: 'stocks', label: 'Stocks' },
  { id: 'market_cap', label: 'Market Cap' },
  { id: 'new', label: 'New' },
];

type TokenCategoryTabsProps = {
  activeTab: DiscoverTab;
  onSelectTab: (tab: DiscoverTab) => void;
};

/** Text-only Token sub-category tabs matching Prediction Markets and dApps sub-tabs. */
export const TokenCategoryTabs = memo(function TokenCategoryTabs({
  activeTab,
  onSelectTab,
}: TokenCategoryTabsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {TOKEN_TABS.map((tab) => {
        const isActive = activeTab === tab.id;

        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${tab.label} tokens`}
            hitSlop={8}
            onPress={() => onSelectTab(tab.id)}
            style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
          >
            <AppText
              style={[
                styles.tabText,
                isActive ? styles.activeText : styles.inactiveText,
              ]}
            >
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  scroll: {
    marginBottom: 8,
    flexGrow: 0,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 24,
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
