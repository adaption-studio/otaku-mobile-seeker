import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import type { ProfileTab } from '../domain/profileTypes';

type ProfileTabsProps = {
  activeTab: ProfileTab;
  onSelectTab: (tab: ProfileTab) => void;
};

const TABS: Array<{ id: ProfileTab; labelKey: string }> = [
  { id: 'general', labelKey: 'profileSettings.tabs.general' },
  { id: 'notifications', labelKey: 'profileSettings.tabs.notifications' },
  { id: 'display', labelKey: 'profileSettings.tabs.display' },
];

export const ProfileTabs = memo(function ProfileTabs({
  activeTab,
  onSelectTab,
}: ProfileTabsProps) {
  const { t } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.id;

        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            hitSlop={4}
            onPress={() => onSelectTab(tab.id)}
            style={({ pressed }) => pressed && styles.pressedPill}
          >
            <AppSquircle
              borderRadius={16}
              borderSmoothing={1}
              backgroundColor={isActive ? palette.white : '#252525'}
              style={styles.tabPill}
            >
              <AppText
                numberOfLines={1}
                style={[
                  styles.tabText,
                  isActive ? styles.activeTabText : styles.inactiveTabText,
                ]}
              >
                {t(tab.labelKey)}
              </AppText>
            </AppSquircle>
          </Pressable>
        );
      })}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    marginBottom: 20,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  pressedPill: {
    transform: [{ scale: 0.96 }],
    opacity: 0.85,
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
