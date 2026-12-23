import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import type { PredictCategory } from '../domain/discoverTypes';

const PREDICT_CATEGORIES: readonly { id: PredictCategory; labelKey: string }[] = [
  { id: 'All', labelKey: 'discoverUi.predictCategories.all' },
  { id: 'Sports', labelKey: 'discoverUi.predictCategories.sports' },
  { id: 'Crypto', labelKey: 'discoverUi.predictCategories.crypto' },
  { id: 'Politics', labelKey: 'discoverUi.predictCategories.politics' },
  { id: 'Esports', labelKey: 'discoverUi.predictCategories.esports' },
  { id: 'Culture', labelKey: 'discoverUi.predictCategories.culture' },
  { id: 'Economics', labelKey: 'discoverUi.predictCategories.economics' },
  { id: 'Tech', labelKey: 'discoverUi.predictCategories.tech' },
  { id: 'Finance', labelKey: 'discoverUi.predictCategories.finance' },
  { id: 'Weather', labelKey: 'discoverUi.predictCategories.weather' },
  { id: 'Mentions', labelKey: 'discoverUi.predictCategories.mentions' },
];

type PredictCategoryTabsProps = {
  activeCategory: PredictCategory;
  onSelectCategory: (category: PredictCategory) => void;
};

/** Scrollable prediction-market category tabs matching Jupiter's full category set. */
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
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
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
