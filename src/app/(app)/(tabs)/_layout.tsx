import { Tabs } from 'expo-router';

import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.brandRed,
        tabBarInactiveTintColor: 'rgba(255, 250, 242, 0.5)',
        tabBarStyle: {
          backgroundColor: palette.ink,
          borderTopColor: 'rgba(255, 255, 255, 0.08)',
        },
        tabBarLabelStyle: {
          fontFamily: Fonts.medium,
          fontSize: 12,
        },
      }}>
      <Tabs.Screen name="portfolio" options={{ title: 'Portfolio' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
