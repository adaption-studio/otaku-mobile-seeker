import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictCategory } from '../domain/discoverTypes';

const PREDICT_CATEGORIES: PredictCategory[] = ['All', 'Politics', 'Crypto', 'Sports', 'Culture'];

type PredictCategoryTabsProps = {
  activeCategory: PredictCategory;
  onSelectCategory: (category: PredictCategory) => void;
};

/** Prediction sub-categories, styled to match the Tokens sub-tabs. */
export const PredictCategoryTabs = memo(function PredictCategoryTabs({
  activeCategory,
  onSelectCategory,
}: PredictCategoryTabsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {PREDICT_CATEGORIES.map((category) => {
        const isActive = activeCategory === category;

        return (
          <Pressable
            key={category}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${category} category`}
            onPress={() => onSelectCategory(category)}
            hitSlop={8}
            style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
          >
            <AppText style={[styles.tabText, isActive ? styles.activeText : styles.inactiveText]}>
              {category}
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
