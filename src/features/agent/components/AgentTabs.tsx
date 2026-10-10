import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { AgentCategoryTab } from '../domain/agentTypes';

type AgentTabsProps = {
  activeTab: AgentCategoryTab;
  onSelectTab: (tab: AgentCategoryTab) => void;
};

const TABS: { id: AgentCategoryTab; label: string }[] = [
  { id: 'assets', label: 'Assets' },
  { id: 'activity', label: 'Activity' },
];

export const AgentTabs = memo(function AgentTabs({
  activeTab,
  onSelectTab,
}: AgentTabsProps) {
  return (
    <View style={styles.container}>
      {TABS.map((tab) => {
        const isActive = activeTab === tab.id;

        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${tab.label} tab`}
            onPress={() => onSelectTab(tab.id)}
            style={styles.tabButton}
          >
            <AppText
              style={[
                styles.tabLabel,
                isActive ? styles.tabLabelActive : styles.tabLabelInactive,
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
    gap: 20,
    paddingHorizontal: 20,
    marginTop: 16,
    marginBottom: 8,
  },
  tabButton: {
    paddingVertical: 6,
  },
  tabLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    lineHeight: 18,
  },
  tabLabelActive: {
    color: '#FFFFFF',
  },
  tabLabelInactive: {
    color: 'rgba(255, 255, 255, 0.40)',
  },
});
