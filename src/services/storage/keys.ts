/**
 * Non-secret storage keys.
 *
 * Never add keys for secrets here. Seed Vault auth tokens, PINs, seed phrases,
 * private keys, and signing material must never be persisted by the app.
 */
export const StorageKeys = {
  onboardingAcceptedTerms: 'onboarding.acceptedTerms',
  onboardingCompleted: 'onboarding.completed',
  onboardingReferralCode: 'onboarding.referralCode',
  onboardingNotificationsEnabled: 'onboarding.notificationsEnabled',
  onboardingVoiceAssistantEnabled: 'onboarding.voiceAssistantEnabled',
  onboardingCameraEnabled: 'onboarding.cameraEnabled',
  onboardingScreenCaptureEnabled: 'onboarding.screenCaptureEnabled',
  lockEnabled: 'lock.enabled',
  lockMethod: 'lock.method',
  lockPinSet: 'lock.pinSet',
  settingsUsername: 'settings.username',
  settingsTheme: 'settings.theme',
  settingsLanguage: 'settings.language',
  settingsCurrency: 'settings.currency',
  settingsAutoRefresh: 'settings.autoRefresh',
  settingsSoundEffects: 'settings.soundEffects',
  settingsHapticFeedback: 'settings.hapticFeedback',
  settingsPushNotifications: 'settings.pushNotifications',
  settingsTransactionAlerts: 'settings.transactionAlerts',
  settingsMarketAlerts: 'settings.marketAlerts',
  settingsSecurityAlerts: 'settings.securityAlerts',
  settingsHideSmallBalances: 'settings.hideSmallBalances',
  settingsShowMarketCap: 'settings.showMarketCap',
  settingsCompactMode: 'settings.compactMode',
  queueTransactions: 'queue.transactions',
  queueRequests: 'queue.requests',
  realtimeLastEventId: 'realtime.lastEventId',
  gamificationStats: 'gamification.stats',
  walletActiveAddress: 'wallet.activeAddress',
  walletProfile: 'wallet.profile',
  walletAccounts: 'wallet.accounts',
  predictFavorites: 'predict.favorites',
  assistantHasChatted: 'assistant.hasChatted',
} as const;

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];

/** How the app is unlocked. Both use the OS credential; no passcode is stored. */
export type LockMethod = 'biometric' | 'passcode';
