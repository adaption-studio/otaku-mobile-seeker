import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { AppTabBar, AppTabButton } from '@/design/components/AppTabBar';
import { palette } from '@/design/foundations/colors';
import { resolveUserAvatarUri } from '@/services/profile/defaultAvatars';
import { useWalletProfile } from '@/services/profile/useWalletProfile';
import { useActiveWalletAddress } from '@/services/wallet/walletAccountService';
import { useTranslation } from '@/shared/hooks/useTranslation';

const ICONS = {
  home: require('@/assets/nav-bar/home.png'),
  sparkles: require('@/assets/nav-bar/sparkles.png'),
  discover: require('@/assets/nav-bar/discover.png'),
};

export const unstable_settings = {
  anchor: 'portfolio',
  initialRouteName: 'portfolio',
};

export default function TabsLayout() {
  const { t } = useTranslation();
  const profile = useWalletProfile();
  const activeAddress = useActiveWalletAddress();

  const avatarUri = useMemo(
    () => resolveUserAvatarUri(profile?.avatarUrl, activeAddress),
    [activeAddress, profile?.avatarUrl],
  );

  const avatarSource = useMemo(() => ({ uri: avatarUri }), [avatarUri]);

  return (
    <Tabs style={styles.tabs}>
      <TabSlot detachInactiveScreens={false} style={styles.tabSlot} />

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
            <AppTabButton label={t('tabs.profile')} source={avatarSource} avatar />
          </TabTrigger>
        </AppTabBar>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  tabSlot: {
    flex: 1,
    backgroundColor: palette.ink,
  },
});
