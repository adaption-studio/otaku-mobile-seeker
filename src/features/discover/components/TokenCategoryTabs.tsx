import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import type { DiscoverTab } from '../domain/discoverTypes';

type TokenTabOption = {
  id: DiscoverTab;
  labelKey: string;
};

const TOKEN_TABS: readonly TokenTabOption[] = [
  { id: 'trending', labelKey: 'discoverUi.tokenTabs.trending' },
  { id: 'volume', labelKey: 'discoverUi.tokenTabs.volume' },
  { id: 'stocks', labelKey: 'discoverUi.tokenTabs.stocks' },
  { id: 'market_cap', labelKey: 'discoverUi.tokenTabs.marketCap' },
  { id: 'new', labelKey: 'discoverUi.tokenTabs.new' },
  { id: 'bookmarked', labelKey: 'discoverUi.tokenTabs.bookmarked' },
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
  const { t } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {TOKEN_TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        const label = t(tab.labelKey);

        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={label}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
            onPress={() => onSelectTab(tab.id)}
            style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
          >
            <AppText
              style={[
                styles.tabText,
                isActive ? styles.activeText : styles.inactiveText,
              ]}
            >
              {label}
            </AppText>
            <View
              style={[
                styles.activeIndicator,
                isActive && styles.activeIndicatorVisible,
              ]}
            />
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
    gap: 18,
    paddingHorizontal: 24,
  },
  tabItem: {
    minHeight: 32,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 6,
  },
  tabText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    lineHeight: 18,
  },
  activeText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displaySemibold,
  },
  inactiveText: {
    color: 'rgba(255, 255, 255, 0.44)',
  },
  activeIndicator: {
    marginTop: 5,
    height: 2,
    width: '100%',
    borderRadius: 1,
    backgroundColor: 'transparent',
  },
  activeIndicatorVisible: {
    backgroundColor: '#FFFFFF',
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
});
