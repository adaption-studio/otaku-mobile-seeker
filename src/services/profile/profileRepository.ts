import { parseJsonBody } from '@/services/api/json';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

/** Non-secret display profile returned by the auth server on sign-in. */
export interface WalletProfile {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
}

/**
 * Persists the wallet's public display profile (username/avatar) in MMKV.
 * Never stores keys or secrets — display metadata only.
 */
export const profileRepository = {
  get(): WalletProfile | null {
    const raw = nonSecretStorage.getString(StorageKeys.walletProfile);

    if (raw === undefined || raw.length === 0) {
      return null;
    }

    try {
      return parseJsonBody<WalletProfile>(raw);
    } catch (cause: unknown) {
      console.warn('[ProfileRepository] Failed to parse stored profile:', cause);

      return null;
    }
  },

  set(profile: WalletProfile): void {
    nonSecretStorage.setString(StorageKeys.walletProfile, JSON.stringify(profile));
  },

  setUsername(username: string): void {
    const current = this.get();

    this.set({
      username,
      displayName: current?.displayName ?? null,
      avatarUrl: current?.avatarUrl ?? null,
    });
  },

  clear(): void {
    nonSecretStorage.remove(StorageKeys.walletProfile);
  },
};
