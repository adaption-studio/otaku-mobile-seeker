import * as Localization from 'expo-localization';

import { resolveLocaleToLanguage, type SupportedLanguage } from './translator';

export function detectBestSystemLanguage(): SupportedLanguage {
  try {
    const locales = Localization.getLocales();

    if (!locales || locales.length === 0) {
      return 'en';
    }

    for (const locale of locales) {
      if (locale.languageCode) {
        const fromCode = resolveLocaleToLanguage(locale.languageCode);

        if (fromCode) {
          return fromCode;
        }
      }

      if (locale.languageTag) {
        const fromTag = resolveLocaleToLanguage(locale.languageTag);

        if (fromTag) {
          return fromTag;
        }
      }
    }

    return 'en';
  } catch (err: unknown) {
    console.warn('[i18n] Failed to detect system language:', err);

    return 'en';
  }
}
