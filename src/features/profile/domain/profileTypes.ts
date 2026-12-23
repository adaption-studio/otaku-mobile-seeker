import type { WidgetMarketSource, WidgetThemePreference } from '@/services/widgets/widgetTypes';

export type ProfileTab = 'general' | 'ai' | 'security' | 'notifications' | 'display';

export type CurrencyOption =
  | 'USD'
  | 'SOL'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'NGN'
  | 'INR'
  | 'BRL'
  | 'VND'
  | 'PHP'
  | 'PKR';

export type LanguageOption =
  | 'en'
  | 'ar'
  | 'de'
  | 'es'
  | 'fr'
  | 'hi'
  | 'ko'
  | 'pt'
  | 'ru'
  | 'tr'
  | 'ur'
  | 'vi'
  | 'zh';

export type CurrencyItem = {
  code: CurrencyOption;
  symbol: string;
  name: string;
  label: string;
};

export type LanguageItem = {
  code: LanguageOption;
  nativeLabel: string;
  englishName: string;
};

export const CURRENCY_OPTIONS: readonly CurrencyItem[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', label: 'USD ($)' },
  { code: 'SOL', symbol: '◎', name: 'Solana', label: 'SOL (◎)' },
  { code: 'EUR', symbol: '€', name: 'Euro', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', name: 'British Pound', label: 'GBP (£)' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', label: 'JPY (¥)' },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', label: 'NGN (₦)' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', label: 'INR (₹)' },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', label: 'BRL (R$)' },
  { code: 'VND', symbol: '₫', name: 'Vietnamese Dong', label: 'VND (₫)' },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', label: 'PHP (₱)' },
  { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee', label: 'PKR (₨)' },
];

export const LANGUAGE_OPTIONS: readonly LanguageItem[] = [
  { code: 'en', nativeLabel: 'English', englishName: 'English' },
  { code: 'ar', nativeLabel: 'العربية', englishName: 'Arabic' },
  { code: 'de', nativeLabel: 'Deutsch', englishName: 'German' },
  { code: 'es', nativeLabel: 'Español', englishName: 'Spanish' },
  { code: 'fr', nativeLabel: 'Français', englishName: 'French' },
  { code: 'hi', nativeLabel: 'हिन्दी', englishName: 'Hindi' },
  { code: 'ko', nativeLabel: '한국어', englishName: 'Korean' },
  { code: 'pt', nativeLabel: 'Português', englishName: 'Portuguese' },
  { code: 'ru', nativeLabel: 'Русский', englishName: 'Russian' },
  { code: 'tr', nativeLabel: 'Türkçe', englishName: 'Turkish' },
  { code: 'ur', nativeLabel: 'اردو', englishName: 'Urdu' },
  { code: 'vi', nativeLabel: 'Tiếng Việt', englishName: 'Vietnamese' },
  { code: 'zh', nativeLabel: '中文', englishName: 'Chinese' },
];

export type ProfileSettings = {
  username: string;
  language: LanguageOption;
  currency: CurrencyOption;
  autoRefresh: boolean;
  soundEffects: boolean;
  hapticFeedback: boolean;
  pushNotifications: boolean;
  transactionAlerts: boolean;
  marketAlerts: boolean;
  securityAlerts: boolean;
  hideSmallBalances: boolean;
  showMarketCap: boolean;
  compactMode: boolean;
  widgetSource: WidgetMarketSource;
  widgetTheme: WidgetThemePreference;
};

export const DEFAULT_PROFILE_SETTINGS: ProfileSettings = {
  username: '@uselesstrader',
  language: 'en',
  currency: 'USD',
  autoRefresh: true,
  soundEffects: false,
  hapticFeedback: true,
  pushNotifications: true,
  transactionAlerts: true,
  marketAlerts: false,
  securityAlerts: true,
  hideSmallBalances: false,
  showMarketCap: true,
  compactMode: false,
  widgetSource: 'memes',
  widgetTheme: 'auto',
};
