export type ProfileTab = 'general' | 'notifications' | 'display';

export type CurrencyOption = 'USD' | 'SOL';

export type ThemeOption = 'Dark' | 'System';

export type LanguageOption = 'English' | 'Spanish' | 'Japanese';

export type ProfileSettings = {
  username: string;
  theme: ThemeOption;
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
};

export const DEFAULT_PROFILE_SETTINGS: ProfileSettings = {
  username: '@uselesstrader',
  theme: 'Dark',
  language: 'English',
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
};
