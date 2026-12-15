import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import type { PredictCategory } from '../domain/discoverTypes';

const PREDICT_CATEGORIES: readonly { id: PredictCategory; labelKey: string }[] = [
  { id: 'All', labelKey: 'discoverUi.predictCategories.all' },
  { id: 'Politics', labelKey: 'discoverUi.predictCategories.politics' },
  { id: 'Crypto', labelKey: 'discoverUi.predictCategories.crypto' },
  { id: 'Sports', labelKey: 'discoverUi.predictCategories.sports' },
  { id: 'Culture', labelKey: 'discoverUi.predictCategories.culture' },
  { id: 'Esports', labelKey: 'discoverUi.predictCategories.esports' },
  { id: 'Economics', labelKey: 'discoverUi.predictCategories.economics' },
];

type PredictCategoryTabsProps = {
  activeCategory: PredictCategory;
  onSelectCategory: (category: PredictCategory) => void;
};

/** Text-only prediction-market sub-category tabs matching DappCategoryTabs. */
export const PredictCategoryTabs = memo(function PredictCategoryTabs({
  activeCategory,
  onSelectCategory,
}: PredictCategoryTabsProps) {
  const { t } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {PREDICT_CATEGORIES.map((category) => {
        const isActive = activeCategory === category.id;
        const label = t(category.labelKey);

        return (
          <Pressable
            key={category.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={label}
            hitSlop={8}
            onPress={() => onSelectCategory(category.id)}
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
