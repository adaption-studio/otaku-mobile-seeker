import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';
import type { WidgetMarketSource, WidgetThemePreference } from './widgetTypes';

export const DEFAULT_WIDGET_SOURCE: WidgetMarketSource = 'memes';

export const DEFAULT_WIDGET_THEME: WidgetThemePreference = 'auto';

export function parseWidgetSource(raw: string | undefined): WidgetMarketSource {
  if (!raw) {
    return DEFAULT_WIDGET_SOURCE;
  }

  switch (raw.trim().toLowerCase()) {
    case 'bookmarked':
      return 'bookmarked';
    case 'stocks':
      return 'stocks';
    case 'memes':
      return 'memes';
    default:
      return DEFAULT_WIDGET_SOURCE;
  }
}

export function parseWidgetTheme(raw: string | undefined): WidgetThemePreference {
  if (!raw) {
    return DEFAULT_WIDGET_THEME;
  }

  switch (raw.trim().toLowerCase()) {
    case 'auto':
      return 'auto';
    case 'light':
      return 'light';
    case 'dark':
      return 'dark';
    default:
      return DEFAULT_WIDGET_THEME;
  }
}

export const widgetPreferences = {
  getSource(): WidgetMarketSource {
    return parseWidgetSource(nonSecretStorage.getString(StorageKeys.settingsWidgetSource));
  },

  setSource(source: WidgetMarketSource): void {
    nonSecretStorage.setString(StorageKeys.settingsWidgetSource, source);
  },

  getTheme(): WidgetThemePreference {
    return parseWidgetTheme(nonSecretStorage.getString(StorageKeys.settingsWidgetTheme));
  },

  setTheme(theme: WidgetThemePreference): void {
    nonSecretStorage.setString(StorageKeys.settingsWidgetTheme, theme);
  },
};
