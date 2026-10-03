/**
 * Non-secret storage keys.
 *
 * Never add keys for secrets here. Seed Vault tokens, PINs, seed phrases,
 * private keys, and signing material must never be persisted by the app.
 */
export const StorageKeys = {
  onboardingAcceptedTerms: 'onboarding.acceptedTerms',
} as const;

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];
