import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';
import { widgetPreferences } from '@/services/widgets/widgetPreferences';
import type { WidgetMarketSource, WidgetThemePreference } from '@/services/widgets/widgetTypes';
import {
  CURRENCY_OPTIONS,
  type CurrencyOption,
  DEFAULT_PROFILE_SETTINGS,
  LANGUAGE_OPTIONS,
  type LanguageOption,
  type ProfileSettings,
} from '../domain/profileTypes';

function parseLanguage(val: string | undefined): LanguageOption {
  if (!val) {
    return DEFAULT_PROFILE_SETTINGS.language;
  }

  const trimmed = val.trim();
  const byCode = LANGUAGE_OPTIONS.find((item) => item.code === trimmed.toLowerCase());

  if (byCode) {
    return byCode.code;
  }

  // Migrate legacy English display names stored before ISO codes were adopted.
  const byName = LANGUAGE_OPTIONS.find(
    (item) => item.englishName.toLowerCase() === trimmed.toLowerCase(),
  );

  if (byName) {
    return byName.code;
  }

  return DEFAULT_PROFILE_SETTINGS.language;
}

function parseCurrency(val: string | undefined): CurrencyOption {
  if (!val) {
    return DEFAULT_PROFILE_SETTINGS.currency;
  }

  const upper = val.trim().toUpperCase();
  const found = CURRENCY_OPTIONS.find((item) => item.code === upper);

  if (found) {
    return found.code;
  }

  return DEFAULT_PROFILE_SETTINGS.currency;
}

export const profileRepository = {
  loadSettings(): ProfileSettings {
    const username =
      nonSecretStorage.getString(StorageKeys.settingsUsername) ??
      DEFAULT_PROFILE_SETTINGS.username;

    const language = parseLanguage(nonSecretStorage.getString(StorageKeys.settingsLanguage));

    const currency = parseCurrency(nonSecretStorage.getString(StorageKeys.settingsCurrency));

    const autoRefresh =
      nonSecretStorage.getBoolean(StorageKeys.settingsAutoRefresh) ??
      DEFAULT_PROFILE_SETTINGS.autoRefresh;

    const soundEffects =
      nonSecretStorage.getBoolean(StorageKeys.settingsSoundEffects) ??
      DEFAULT_PROFILE_SETTINGS.soundEffects;

    const hapticFeedback =
      nonSecretStorage.getBoolean(StorageKeys.settingsHapticFeedback) ??
      DEFAULT_PROFILE_SETTINGS.hapticFeedback;

    const pushNotifications =
      nonSecretStorage.getBoolean(StorageKeys.settingsPushNotifications) ??
      DEFAULT_PROFILE_SETTINGS.pushNotifications;

    const transactionAlerts =
      nonSecretStorage.getBoolean(StorageKeys.settingsTransactionAlerts) ??
      DEFAULT_PROFILE_SETTINGS.transactionAlerts;

    const marketAlerts =
      nonSecretStorage.getBoolean(StorageKeys.settingsMarketAlerts) ??
      DEFAULT_PROFILE_SETTINGS.marketAlerts;

    const securityAlerts =
      nonSecretStorage.getBoolean(StorageKeys.settingsSecurityAlerts) ??
      DEFAULT_PROFILE_SETTINGS.securityAlerts;

    const hideSmallBalances =
      nonSecretStorage.getBoolean(StorageKeys.settingsHideSmallBalances) ??
      DEFAULT_PROFILE_SETTINGS.hideSmallBalances;

    const showMarketCap =
      nonSecretStorage.getBoolean(StorageKeys.settingsShowMarketCap) ??
      DEFAULT_PROFILE_SETTINGS.showMarketCap;

    const compactMode =
      nonSecretStorage.getBoolean(StorageKeys.settingsCompactMode) ??
      DEFAULT_PROFILE_SETTINGS.compactMode;

    const widgetSource = widgetPreferences.getSource();
    const widgetTheme = widgetPreferences.getTheme();

    return {
      username,
      language,
      currency,
      autoRefresh,
      soundEffects,
      hapticFeedback,
      pushNotifications,
      transactionAlerts,
      marketAlerts,
      securityAlerts,
      hideSmallBalances,
      showMarketCap,
      compactMode,
      widgetSource,
      widgetTheme,
    };
  },

  setUsername(val: string): void {
    nonSecretStorage.setString(StorageKeys.settingsUsername, val);
  },

  setLanguage(val: LanguageOption): void {
    nonSecretStorage.setString(StorageKeys.settingsLanguage, val);
  },

  setCurrency(val: CurrencyOption): void {
    nonSecretStorage.setString(StorageKeys.settingsCurrency, val);
  },

  setAutoRefresh(val: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.settingsAutoRefresh, val);
  },

  setSoundEffects(val: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.settingsSoundEffects, val);
  },

  setHapticFeedback(val: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.settingsHapticFeedback, val);
  },

  setPushNotifications(val: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.settingsPushNotifications, val);
  },

  setTransactionAlerts(val: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.settingsTransactionAlerts, val);
  },

  setMarketAlerts(val: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.settingsMarketAlerts, val);
  },

  setSecurityAlerts(val: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.settingsSecurityAlerts, val);
  },

  setHideSmallBalances(val: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.settingsHideSmallBalances, val);
  },

  setShowMarketCap(val: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.settingsShowMarketCap, val);
  },

  setCompactMode(val: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.settingsCompactMode, val);
  },

  setWidgetSource(val: WidgetMarketSource): void {
    widgetPreferences.setSource(val);
  },

  setWidgetTheme(val: WidgetThemePreference): void {
    widgetPreferences.setTheme(val);
  },
};
