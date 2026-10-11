import type { KeyringData } from '@/services/vault/types';

let pendingKeyring: KeyringData | null = null;

/**
 * Ephemeral in-memory session holder for keyrings during the onboarding wizard.
 * Wiped as soon as the vault is encrypted and persisted with the user's PIN.
 * Never written to disk or logs.
 */
export const onboardingSession = {
  setPendingKeyring(keyring: KeyringData): void {
    pendingKeyring = keyring;
  },

  getPendingKeyring(): KeyringData | null {
    return pendingKeyring;
  },

  clear(): void {
    pendingKeyring = null;
  },
};
