import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import type { DappCategory } from '../domain/discoverTypes';

const DAPP_CATEGORIES: readonly { id: DappCategory; labelKey: string }[] = [
  { id: 'All', labelKey: 'discoverUi.dappCategories.all' },
  { id: 'DeFi', labelKey: 'discoverUi.dappCategories.defi' },
  { id: 'Tools', labelKey: 'discoverUi.dappCategories.tools' },
  { id: 'Marketplace', labelKey: 'discoverUi.dappCategories.marketplace' },
  { id: 'Trading', labelKey: 'discoverUi.dappCategories.trading' },
];

type DappCategoryTabsProps = {
  activeCategory: DappCategory;
  onSelectCategory: (category: DappCategory) => void;
};

/** dApp sub-categories, styled to match the Tokens and Prediction sub-tabs. */
export const DappCategoryTabs = memo(function DappCategoryTabs({
  activeCategory,
  onSelectCategory,
}: DappCategoryTabsProps) {
  const { t } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {DAPP_CATEGORIES.map((category) => {
        const isActive = activeCategory === category.id;
        const label = t(category.labelKey);

        return (
          <Pressable
            key={category.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={label}
            onPress={() => onSelectCategory(category.id)}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
            style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
          >
            <AppText style={[styles.tabText, isActive ? styles.activeText : styles.inactiveText]}>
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
