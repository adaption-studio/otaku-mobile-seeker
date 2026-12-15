import { APP_UI_TRANSLATIONS } from './appUiTranslations';
import { EXTRA_UI_TRANSLATIONS } from './extraUiTranslations';
import { ONBOARDING_TRANSLATIONS } from './onboardingTranslations';
import { SECONDARY_UI_TRANSLATIONS } from './secondaryUiTranslations';
import {
  SEEKER_TRANSLATIONS,
  type SupportedLanguage,
} from './seekerTranslations';
import { ar } from './translations/ar';
import { de } from './translations/de';
import { en } from './translations/en';
import { es } from './translations/es';
import { fr } from './translations/fr';
import { hi } from './translations/hi';
import { ko } from './translations/ko';
import { pt } from './translations/pt';
import { ru } from './translations/ru';
import { tr } from './translations/tr';
import { ur } from './translations/ur';
import { vi } from './translations/vi';
import { zh } from './translations/zh';

export type { SupportedLanguage };

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = [
  'en',
  'ar',
  'de',
  'es',
  'fr',
  'hi',
  'ko',
  'pt',
  'ru',
  'tr',
  'ur',
  'vi',
  'zh',
];

type TranslationValue = string | readonly string[] | TranslationBranch;

type TranslationBranch = {
  readonly [key: string]: TranslationValue;
};

type TranslationMap = ReadonlyMap<string, string>;

function isTranslationString(value: TranslationValue): value is string {
  return Object.prototype.toString.call(value) === '[object String]';
}

function isTranslationBranch(value: TranslationValue): value is TranslationBranch {
  return !isTranslationString(value) && !Array.isArray(value);
}

function flattenTree(
  branch: TranslationBranch,
  prefix: string,
  target: Map<string, string>,
): void {
  for (const [key, value] of Object.entries(branch)) {
    const fullKey = prefix.length > 0 ? `${prefix}.${key}` : key;

    if (isTranslationString(value)) {
      target.set(fullKey, value);
    } else if (isTranslationBranch(value)) {
      flattenTree(value, fullKey, target);
    }
  }
}

function buildLocaleMap(
  base: TranslationBranch,
  seeker: TranslationBranch,
  appUi: TranslationBranch,
  extraUi: TranslationBranch,
  onboardingUi: TranslationBranch,
  secondaryUi: TranslationBranch,
): TranslationMap {
  const map = new Map<string, string>();

  flattenTree(base, '', map);
  flattenTree(seeker, '', map);
  flattenTree(appUi, '', map);
  flattenTree(extraUi, '', map);
  flattenTree(onboardingUi, '', map);
  flattenTree(secondaryUi, '', map);

  return map;
}

const LOCALE_MAPS: Record<SupportedLanguage, TranslationMap> = {
  ar: buildLocaleMap(ar, SEEKER_TRANSLATIONS.ar, APP_UI_TRANSLATIONS.ar, EXTRA_UI_TRANSLATIONS.ar, ONBOARDING_TRANSLATIONS.ar, SECONDARY_UI_TRANSLATIONS.ar),
  de: buildLocaleMap(de, SEEKER_TRANSLATIONS.de, APP_UI_TRANSLATIONS.de, EXTRA_UI_TRANSLATIONS.de, ONBOARDING_TRANSLATIONS.de, SECONDARY_UI_TRANSLATIONS.de),
  en: buildLocaleMap(en, SEEKER_TRANSLATIONS.en, APP_UI_TRANSLATIONS.en, EXTRA_UI_TRANSLATIONS.en, ONBOARDING_TRANSLATIONS.en, SECONDARY_UI_TRANSLATIONS.en),
  es: buildLocaleMap(es, SEEKER_TRANSLATIONS.es, APP_UI_TRANSLATIONS.es, EXTRA_UI_TRANSLATIONS.es, ONBOARDING_TRANSLATIONS.es, SECONDARY_UI_TRANSLATIONS.es),
  fr: buildLocaleMap(fr, SEEKER_TRANSLATIONS.fr, APP_UI_TRANSLATIONS.fr, EXTRA_UI_TRANSLATIONS.fr, ONBOARDING_TRANSLATIONS.fr, SECONDARY_UI_TRANSLATIONS.fr),
  hi: buildLocaleMap(hi, SEEKER_TRANSLATIONS.hi, APP_UI_TRANSLATIONS.hi, EXTRA_UI_TRANSLATIONS.hi, ONBOARDING_TRANSLATIONS.hi, SECONDARY_UI_TRANSLATIONS.hi),
  ko: buildLocaleMap(ko, SEEKER_TRANSLATIONS.ko, APP_UI_TRANSLATIONS.ko, EXTRA_UI_TRANSLATIONS.ko, ONBOARDING_TRANSLATIONS.ko, SECONDARY_UI_TRANSLATIONS.ko),
  pt: buildLocaleMap(pt, SEEKER_TRANSLATIONS.pt, APP_UI_TRANSLATIONS.pt, EXTRA_UI_TRANSLATIONS.pt, ONBOARDING_TRANSLATIONS.pt, SECONDARY_UI_TRANSLATIONS.pt),
  ru: buildLocaleMap(ru, SEEKER_TRANSLATIONS.ru, APP_UI_TRANSLATIONS.ru, EXTRA_UI_TRANSLATIONS.ru, ONBOARDING_TRANSLATIONS.ru, SECONDARY_UI_TRANSLATIONS.ru),
  tr: buildLocaleMap(tr, SEEKER_TRANSLATIONS.tr, APP_UI_TRANSLATIONS.tr, EXTRA_UI_TRANSLATIONS.tr, ONBOARDING_TRANSLATIONS.tr, SECONDARY_UI_TRANSLATIONS.tr),
  ur: buildLocaleMap(ur, SEEKER_TRANSLATIONS.ur, APP_UI_TRANSLATIONS.ur, EXTRA_UI_TRANSLATIONS.ur, ONBOARDING_TRANSLATIONS.ur, SECONDARY_UI_TRANSLATIONS.ur),
  vi: buildLocaleMap(vi, SEEKER_TRANSLATIONS.vi, APP_UI_TRANSLATIONS.vi, EXTRA_UI_TRANSLATIONS.vi, ONBOARDING_TRANSLATIONS.vi, SECONDARY_UI_TRANSLATIONS.vi),
  zh: buildLocaleMap(zh, SEEKER_TRANSLATIONS.zh, APP_UI_TRANSLATIONS.zh, EXTRA_UI_TRANSLATIONS.zh, ONBOARDING_TRANSLATIONS.zh, SECONDARY_UI_TRANSLATIONS.zh),
};

const SYSTEM_LANGUAGE_ALIASES = new Map<string, SupportedLanguage>([
  ['zh-hans', 'zh'],
  ['zh-hant', 'zh'],
  ['zh-cn', 'zh'],
  ['zh-tw', 'zh'],
  ['pt-br', 'pt'],
  ['pt-pt', 'pt'],
]);

export function isSupportedLanguage(code: string): code is SupportedLanguage {
  return SUPPORTED_LANGUAGES.some((lang) => lang === code);
}

function normalizeSystemLanguageCode(raw: string): string {
  const lower = raw.toLowerCase().trim().replace(/_/g, '-');
  const alias = SYSTEM_LANGUAGE_ALIASES.get(lower);

  if (alias) {
    return alias;
  }

  return lower.split('-')[0] ?? lower;
}

export function resolveLocaleToLanguage(tagOrCode: string): SupportedLanguage | null {
  const normalized = normalizeSystemLanguageCode(tagOrCode);

  if (isSupportedLanguage(normalized)) {
    return normalized;
  }

  return null;
}

export type TranslationParams = Record<string, string | number>;

function interpolate(
  template: string,
  params?: TranslationParams,
): string {
  if (!params) {
    return template;
  }

  const paramEntries = new Map(Object.entries(params));

  return template.replace(/\{\{(\w+)\}\}/g, (_, token: string) => {
    const replacement = paramEntries.get(token);

    return replacement === undefined ? `{{${token}}}` : String(replacement);
  });
}

/**
 * Translates a dot-delimited key for the given language, falling back to English (`en`).
 */
export function translate(
  language: SupportedLanguage,
  key: string,
  params?: TranslationParams,
): string {
  const direct = LOCALE_MAPS[language].get(key);

  if (direct !== undefined) {
    return interpolate(direct, params);
  }

  if (language !== 'en') {
    const fallback = LOCALE_MAPS.en.get(key);

    if (fallback !== undefined) {
      return interpolate(fallback, params);
    }
  }

  return key;
}
