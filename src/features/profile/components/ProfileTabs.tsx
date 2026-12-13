import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { ProfileTab } from '../domain/profileTypes';

type ProfileTabsProps = {
  activeTab: ProfileTab;
  onSelectTab: (tab: ProfileTab) => void;
};

const TABS: Array<{ id: ProfileTab; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'display', label: 'Display' },
];

export const ProfileTabs = memo(function ProfileTabs({
  activeTab,
  onSelectTab,
}: ProfileTabsProps) {
  return (
    <View style={styles.container}>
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
                style={[
                  styles.tabText,
                  isActive ? styles.activeTabText : styles.inactiveTabText,
                ]}
              >
                {tab.label}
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
    marginBottom: 20,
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
