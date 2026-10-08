import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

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
            onPress={() => onSelectTab(tab.id)}
            style={({ pressed }) => [
              styles.tabPill,
              isActive ? styles.activePill : styles.inactivePill,
              pressed && styles.pressedPill,
            ]}
          >
            <AppText
              style={[
                styles.tabText,
                isActive ? styles.activeTabText : styles.inactiveTabText,
              ]}
            >
              {tab.label}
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
    gap: 8,
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
  },
  activePill: {
    backgroundColor: palette.white,
  },
  inactivePill: {
    backgroundColor: '#252525',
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
