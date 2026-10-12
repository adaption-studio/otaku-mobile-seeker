import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { DiscoverSection } from '../domain/discoverTypes';

type SectionOption = {
  id: DiscoverSection;
  label: string;
};

const SECTIONS: SectionOption[] = [
  { id: 'tokens', label: 'Tokens' },
  { id: 'predict', label: 'Predict' },
  { id: 'dapps', label: 'dApps' },
];

type DiscoverSectionTabsProps = {
  activeSection: DiscoverSection;
  onSelectSection: (section: DiscoverSection) => void;
};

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
            style={({ pressed }) => [styles.pressable, pressed && styles.pressedPill]}
          >
            <AppSquircle
              borderRadius={16}
              borderSmoothing={1}
              backgroundColor={isActive ? palette.white : '#252525'}
              style={styles.tabPill}
            >
              <AppText
                style={[
                  styles.tabText,
                  isActive ? styles.activeTabText : styles.inactiveTabText,
                ]}
              >
                {section.label}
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
  },
  pressable: {
    borderRadius: 16,
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  pressedPill: {
    opacity: 0.8,
  },
  tabText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    lineHeight: 18,
  },
  activeTabText: {
    color: '#1A1A1A',
  },
  inactiveTabText: {
    color: 'rgba(255, 255, 255, 0.40)',
  },
});
