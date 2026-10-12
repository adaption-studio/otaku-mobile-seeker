import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { DappCategory, DappSortOption } from '../domain/discoverTypes';

const CATEGORIES: DappCategory[] = ['All', 'DeFi', 'Tools', 'Marketplace', 'Trading'];

type DappFilterPillsProps = {
  activeCategory: DappCategory;
  onSelectCategory: (category: DappCategory) => void;
  activeSort: DappSortOption;
  onToggleSort: () => void;
};

export const DappFilterPills = memo(function DappFilterPills({
  activeCategory,
  onSelectCategory,
  activeSort,
  onToggleSort,
}: DappFilterPillsProps) {
  const handleCycleCategory = () => {
    const currentIndex = CATEGORIES.indexOf(activeCategory);
    const nextIndex = (currentIndex + 1) % CATEGORIES.length;

    onSelectCategory(CATEGORIES[nextIndex]);
  };

  return (
    <View style={styles.container}>
      {/* Rank Sort Pill */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sort by ${activeSort}`}
        onPress={onToggleSort}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <AppSquircle
          borderRadius={14}
          borderSmoothing={1}
          backgroundColor="#252525"
          style={styles.pill}
        >
          <AppText style={styles.pillText}>
            {activeSort === 'rank' ? 'Rank' : 'Name'}
          </AppText>
          <Ionicons name="chevron-down" size={12} color="rgba(255, 255, 255, 0.60)" />
        </AppSquircle>
      </Pressable>

      {/* Category Filter Pill */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Filter category: ${activeCategory}`}
        onPress={handleCycleCategory}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <AppSquircle
          borderRadius={14}
          borderSmoothing={1}
          backgroundColor={activeCategory !== 'All' ? 'rgba(255, 255, 255, 0.12)' : '#252525'}
          style={styles.pill}
        >
          <AppText
            style={[
              styles.pillText,
              activeCategory !== 'All' && styles.activePillText,
            ]}
          >
            {activeCategory === 'All' ? 'Solana' : activeCategory}
          </AppText>
          <Ionicons
            name="chevron-down"
            size={12}
            color={activeCategory !== 'All' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.60)'}
          />
        </AppSquircle>
      </Pressable>

      {/* Timeframe Pill */}
      <AppSquircle
        borderRadius={14}
        borderSmoothing={1}
        backgroundColor="#252525"
        style={styles.pill}
      >
        <AppText style={styles.pillText}>24h</AppText>
        <Ionicons name="chevron-down" size={12} color="rgba(255, 255, 255, 0.60)" />
      </AppSquircle>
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
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pressed: {
    opacity: 0.75,
  },
  pillText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.70)',
  },
  activePillText: {
    color: '#FFFFFF',
  },
});
