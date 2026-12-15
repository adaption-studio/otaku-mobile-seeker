import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageSource } from 'expo-image';
import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import type { DiscoverSection } from '../domain/discoverTypes';

const CAT_TOKENS_ICON = require('@/assets/discover/cat-tokens.svg');

const CAT_PREDICTIONS_ICON = require('@/assets/discover/cat-predictions.svg');

const CAT_PERPS_ICON = require('@/assets/discover/cat-perps.svg');

type SectionOption = {
  id: DiscoverSection;
  labelKey: string;
  iconSource?: ImageSource;
  ionicon?: keyof typeof Ionicons.glyphMap;
};

const SECTIONS: readonly SectionOption[] = [
  { id: 'tokens', labelKey: 'discoverUi.sections.tokens', iconSource: CAT_TOKENS_ICON },
  { id: 'predict', labelKey: 'discoverUi.sections.predict', iconSource: CAT_PREDICTIONS_ICON },
  { id: 'perps', labelKey: 'discoverUi.sections.perps', iconSource: CAT_PERPS_ICON },
  { id: 'dapps', labelKey: 'discoverUi.sections.dapps', ionicon: 'globe-outline' },
];

type DiscoverSectionTabsProps = {
  activeSection: DiscoverSection;
  onSelectSection: (section: DiscoverSection) => void;
};

/** Pill-styled Discover category bar with custom SVG icons (excluding NFTs). */
export const DiscoverSectionTabs = memo(function DiscoverSectionTabs({
  activeSection,
  onSelectSection,
}: DiscoverSectionTabsProps) {
  const { t } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {SECTIONS.map((section) => {
        const isActive = activeSection === section.id;
        const iconTint = isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.65)';

        const label = t(section.labelKey);

        return (
          <Pressable
            key={section.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={label}
            onPress={() => onSelectSection(section.id)}
            style={({ pressed }) => [
              styles.pill,
              isActive ? styles.activePill : styles.inactivePill,
              pressed && styles.pressed,
            ]}
          >
            {section.iconSource !== undefined ? (
              <Image
                source={section.iconSource}
                style={styles.pillIcon}
                contentFit="contain"
                tintColor={iconTint}
              />
            ) : section.ionicon !== undefined ? (
              <Ionicons name={section.ionicon} size={17} color={iconTint} />
            ) : null}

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
    flexGrow: 0,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  pill: {
    height: 40,
    borderRadius: 100,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  inactivePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  pillIcon: {
    width: 17,
    height: 17,
  },
  tabText: {
    fontSize: 14,
    lineHeight: 18,
  },
  activeText: {
    fontFamily: Fonts.displayMedium,
    color: '#FFFFFF',
  },
  inactiveText: {
    fontFamily: Fonts.displayRegular,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  pressed: {
    opacity: 0.75,
  },
});
