import { useCallback, useState } from 'react';
import { Vibration } from 'react-native';

import { profileRepository as walletProfileRepository } from '@/services/profile/profileRepository';
import { widgetSyncService } from '@/services/widgets/widgetSyncService';
import type { WidgetMarketSource, WidgetThemePreference } from '@/services/widgets/widgetTypes';
import { usePreferencesContext } from '@/shared/providers/PreferencesProvider';
import { profileRepository } from '../data/profileRepository';
import type {
  CurrencyOption,
  LanguageOption,
  ProfileSettings,
  ProfileTab,
} from '../domain/profileTypes';

export function useProfileSettings() {
  const [activeTab, setActiveTab] = useState<ProfileTab>('general');

  const {
    language,
    setLanguage: setGlobalLanguage,
    currency,
    setCurrency: setGlobalCurrency,
  } = usePreferencesContext();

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

  const setLanguage = useCallback(
    (val: LanguageOption) => {
      setSettings((prev) => ({ ...prev, language: val }));
      setGlobalLanguage(val);
      profileRepository.setLanguage(val);
    },
    [setGlobalLanguage],
  );

  const setCurrency = useCallback(
    (val: CurrencyOption) => {
      setSettings((prev) => ({ ...prev, currency: val }));
      setGlobalCurrency(val);
      profileRepository.setCurrency(val);
    },
    [setGlobalCurrency],
  );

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

  const setWidgetSource = useCallback((val: WidgetMarketSource) => {
    setSettings((prev) => ({ ...prev, widgetSource: val }));
    profileRepository.setWidgetSource(val);
    void widgetSyncService.syncWidget();
  }, []);

  const setWidgetTheme = useCallback((val: WidgetThemePreference) => {
    setSettings((prev) => ({ ...prev, widgetTheme: val }));
    profileRepository.setWidgetTheme(val);
    void widgetSyncService.syncWidget();
  }, []);

  return {
    activeTab,
    setActiveTab,
    settings: {
      ...settings,
      language,
      currency,
    },
    setUsername,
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
    setWidgetSource,
    setWidgetTheme,
  };
}
