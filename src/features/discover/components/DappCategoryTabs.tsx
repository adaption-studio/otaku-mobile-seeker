import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { DappCategory } from '../domain/discoverTypes';

const DAPP_CATEGORIES: DappCategory[] = ['All', 'DeFi', 'Tools', 'Marketplace', 'Trading'];

type DappCategoryTabsProps = {
  activeCategory: DappCategory;
  onSelectCategory: (category: DappCategory) => void;
};

/** dApp sub-categories, styled to match the top section tabs. */
export const DappCategoryTabs = memo(function DappCategoryTabs({
  activeCategory,
  onSelectCategory,
}: DappCategoryTabsProps) {
  return (
    <View style={styles.container}>
      {DAPP_CATEGORIES.map((category) => {
        const isActive = activeCategory === category;

        return (
          <Pressable
            key={category}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${category} category`}
            onPress={() => onSelectCategory(category)}
            style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
          >
            <AppSquircle
              borderRadius={16}
              borderSmoothing={1}
              backgroundColor={isActive ? palette.white : '#252525'}
              style={styles.pill}
            >
              <AppText style={[styles.pillText, isActive ? styles.activeText : styles.inactiveText]}>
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
  pressable: {
    borderRadius: 16,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  pressed: {
    opacity: 0.8,
  },
  pillText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    lineHeight: 18,
  },
  activeText: {
    color: '#1A1A1A',
  },
  inactiveText: {
    color: 'rgba(255, 255, 255, 0.40)',
  },
});
