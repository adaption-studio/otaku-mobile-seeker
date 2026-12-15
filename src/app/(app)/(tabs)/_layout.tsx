import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { StyleSheet } from 'react-native';

import { AppTabBar, AppTabButton } from '@/design/components/AppTabBar';
import { useTranslation } from '@/shared/hooks/useTranslation';

const ICONS = {
  home: require('@/assets/nav-bar/home.png'),
  sparkles: require('@/assets/nav-bar/sparkles.png'),
  discover: require('@/assets/nav-bar/discover.png'),
  avatar: require('@/assets/nav-bar/avatar.png'),
};

export const unstable_settings = {
  initialRouteName: 'portfolio',
};

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs style={styles.tabs} options={{ initialRouteName: 'portfolio' }}>
      <TabSlot />

      <TabList asChild>
        <AppTabBar>
          <TabTrigger name="portfolio" href="/portfolio" asChild>
            <AppTabButton label={t('tabs.home')} source={ICONS.home} />
          </TabTrigger>
          <TabTrigger name="ai" href="/ai" asChild>
            <AppTabButton label={t('tabs.agent')} source={ICONS.sparkles} />
          </TabTrigger>
          <TabTrigger name="discover" href="/discover" asChild>
            <AppTabButton label={t('tabs.discover')} source={ICONS.discover} />
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <AppTabButton label={t('tabs.profile')} source={ICONS.avatar} avatar />
          </TabTrigger>
        </AppTabBar>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flex: 1,
  },
});
