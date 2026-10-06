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
  lockEnabled: 'lock.enabled',
  lockMethod: 'lock.method',
  lockPinSet: 'lock.pinSet',
} as const;

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];

/** How the app is unlocked. Both use the OS credential; no passcode is stored. */
export type LockMethod = 'biometric' | 'passcode';
