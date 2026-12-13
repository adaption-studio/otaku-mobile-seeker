import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictCategory } from '../domain/discoverTypes';

const PREDICT_CATEGORIES: readonly PredictCategory[] = [
  'All',
  'Politics',
  'Crypto',
  'Sports',
  'Culture',
  'Esports',
  'Economics',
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
            accessibilityLabel={`${category} prediction markets`}
            hitSlop={8}
            onPress={() => onSelectCategory(category)}
            style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
          >
            <AppText
              style={[
                styles.tabText,
                isActive ? styles.activeText : styles.inactiveText,
              ]}
            >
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
