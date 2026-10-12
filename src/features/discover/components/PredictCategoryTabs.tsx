import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictCategory } from '../domain/discoverTypes';

const PREDICT_CATEGORIES: PredictCategory[] = [
  'All',
  'Politics',
  'Crypto',
  'Sports',
  'Culture',
];

type PredictCategoryTabsProps = {
  activeCategory: PredictCategory;
  onSelectCategory: (category: PredictCategory) => void;
};

export const PredictCategoryTabs = memo(function PredictCategoryTabs({
  activeCategory,
  onSelectCategory,
}: PredictCategoryTabsProps) {
  return (
    <View style={styles.container}>
      {PREDICT_CATEGORIES.map((category) => {
        const isActive = activeCategory === category;

        return (
          <Pressable
            key={category}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${category} category`}
            onPress={() => onSelectCategory(category)}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <AppSquircle
              borderRadius={14}
              borderSmoothing={1}
              backgroundColor={isActive ? 'rgba(255, 255, 255, 0.15)' : '#252525'}
              style={styles.pill}
            >
              <AppText
                style={[
                  styles.pillText,
                  isActive ? styles.activeText : styles.inactiveText,
                ]}
              >
                {category}
              </AppText>
            </AppSquircle>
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
    gap: 8,
    paddingHorizontal: 25,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pressed: {
    opacity: 0.75,
  },
  pillText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 16,
  },
  activeText: {
    color: '#FFFFFF',
  },
  inactiveText: {
    color: 'rgba(255, 255, 255, 0.40)',
  },
});
