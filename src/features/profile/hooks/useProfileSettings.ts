import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Vibration } from 'react-native';

import { useNotification } from '@/shared/providers/NotificationProvider';
import { profileRepository } from '../data/profileRepository';
import type {
  CurrencyOption,
  LanguageOption,
  ProfileSettings,
  ProfileTab,
  ThemeOption,
} from '../domain/profileTypes';

export function useProfileSettings() {
  const router = useRouter();
  const { showSuccess } = useNotification();

  const [activeTab, setActiveTab] = useState<ProfileTab>('general');

  const [settings, setSettings] = useState<ProfileSettings>(() =>
    profileRepository.loadSettings(),
  );

  const setUsername = useCallback((val: string) => {
    setSettings((prev) => ({ ...prev, username: val }));
    profileRepository.setUsername(val);
  }, []);

  const setTheme = useCallback((val: ThemeOption) => {
    setSettings((prev) => ({ ...prev, theme: val }));
    profileRepository.setTheme(val);
  }, []);

  const setLanguage = useCallback((val: LanguageOption) => {
    setSettings((prev) => ({ ...prev, language: val }));
    profileRepository.setLanguage(val);
  }, []);

  const setCurrency = useCallback((val: CurrencyOption) => {
    setSettings((prev) => ({ ...prev, currency: val }));
    profileRepository.setCurrency(val);
  }, []);

  const setAutoRefresh = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, autoRefresh: val }));
    profileRepository.setAutoRefresh(val);
  }, []);

  const setSoundEffects = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, soundEffects: val }));
    profileRepository.setSoundEffects(val);
  }, []);

  const setHapticFeedback = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, hapticFeedback: val }));
    profileRepository.setHapticFeedback(val);

    if (val) {
      Vibration.vibrate(15);
    }
  }, []);

  const setPushNotifications = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, pushNotifications: val }));
    profileRepository.setPushNotifications(val);
  }, []);

  const setTransactionAlerts = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, transactionAlerts: val }));
    profileRepository.setTransactionAlerts(val);
  }, []);

  const setMarketAlerts = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, marketAlerts: val }));
    profileRepository.setMarketAlerts(val);
  }, []);

  const setSecurityAlerts = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, securityAlerts: val }));
    profileRepository.setSecurityAlerts(val);
  }, []);

  const setHideSmallBalances = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, hideSmallBalances: val }));
    profileRepository.setHideSmallBalances(val);
  }, []);

  const setShowMarketCap = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, showMarketCap: val }));
    profileRepository.setShowMarketCap(val);
  }, []);

  const setCompactMode = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, compactMode: val }));
    profileRepository.setCompactMode(val);
  }, []);

  const handleLogout = useCallback(() => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out of your wallet session?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: () => {
            showSuccess('Logged Out', 'Successfully logged out of your wallet session.');
            router.replace('/(auth)');
          },
        },
      ],
    );
  }, [router, showSuccess]);

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/portfolio');
    }
  }, [router]);

  return {
    activeTab,
    setActiveTab,
    settings,
    setUsername,
    setTheme,
    setLanguage,
    setCurrency,
    setAutoRefresh,
    setSoundEffects,
    setHapticFeedback,
    setPushNotifications,
    setTransactionAlerts,
    setMarketAlerts,
    setSecurityAlerts,
    setHideSmallBalances,
    setShowMarketCap,
    setCompactMode,
    handleLogout,
    handleGoBack,
  };
}
