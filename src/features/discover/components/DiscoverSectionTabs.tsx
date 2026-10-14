import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { DiscoverSection } from '../domain/discoverTypes';

type SectionOption = {
  id: DiscoverSection;
  label: string;
};

const SECTIONS: SectionOption[] = [
  { id: 'tokens', label: 'Tokens' },
  { id: 'predict', label: 'Prediction' },
  { id: 'dapps', label: 'dApps' },
];

type DiscoverSectionTabsProps = {
  activeSection: DiscoverSection;
  onSelectSection: (section: DiscoverSection) => void;
};

/** Top-level Discover tabs (Tokens · Prediction · dApps), styled like the sub-tabs. */
export const DiscoverSectionTabs = memo(function DiscoverSectionTabs({
  activeSection,
  onSelectSection,
}: DiscoverSectionTabsProps) {
  return (
    <View style={styles.container}>
      {SECTIONS.map((section) => {
        const isActive = activeSection === section.id;

        return (
          <Pressable
            key={section.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${section.label} section`}
            onPress={() => onSelectSection(section.id)}
            hitSlop={8}
            style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
          >
            <AppText style={[styles.tabText, isActive ? styles.activeText : styles.inactiveText]}>
              {section.label}
            </AppText>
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
    gap: 16,
    paddingHorizontal: 25,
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
