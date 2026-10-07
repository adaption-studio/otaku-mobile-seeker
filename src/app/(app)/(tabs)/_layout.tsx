import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { StyleSheet } from 'react-native';

import { AppTabBar, AppTabButton } from '@/design/components/AppTabBar';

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
  return (
    <Tabs style={styles.tabs} options={{ initialRouteName: 'portfolio' }}>
      <TabSlot />

      <TabList asChild>
        <AppTabBar>
          <TabTrigger name="portfolio" href="/portfolio" asChild>
            <AppTabButton label="Home" source={ICONS.home} />
          </TabTrigger>
          <TabTrigger name="ai" href="/ai" asChild>
            <AppTabButton label="Agent" source={ICONS.sparkles} />
          </TabTrigger>
          <TabTrigger name="discover" href="/discover" asChild>
            <AppTabButton label="Discover" source={ICONS.discover} />
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <AppTabButton label="Profile" source={ICONS.avatar} avatar />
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
