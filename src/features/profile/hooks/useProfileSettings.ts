import { useCallback, useState } from 'react';
import { Vibration } from 'react-native';

import { profileRepository as walletProfileRepository } from '@/services/profile/profileRepository';
import { profileRepository } from '../data/profileRepository';
import type {
  CurrencyOption,
  LanguageOption,
  ProfileSettings,
  ProfileTab,
  ThemeOption,
} from '../domain/profileTypes';

export function useProfileSettings() {
  const [activeTab, setActiveTab] = useState<ProfileTab>('general');

  const [settings, setSettings] = useState<ProfileSettings>(() => {
    const loaded = profileRepository.loadSettings();
    const wallet = walletProfileRepository.get();

    return wallet !== null && wallet.username.length > 0
      ? { ...loaded, username: wallet.username }
      : loaded;
  });

  const setUsername = useCallback((val: string) => {
    setSettings((prev) => ({ ...prev, username: val }));
    profileRepository.setUsername(val);
    // Keep the home header (which reads the wallet profile) in sync.
    walletProfileRepository.setUsername(val);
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
  };
}
