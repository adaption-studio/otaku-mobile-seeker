import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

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

/** dApp sub-categories, styled to match the Tokens sub-tabs. */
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
            hitSlop={8}
            style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
          >
            <AppText style={[styles.tabText, isActive ? styles.activeText : styles.inactiveText]}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  scroll: {
    marginBottom: 16,
    flexGrow: 0,
  },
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
