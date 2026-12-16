import { useSyncExternalStore } from 'react';

import { StorageKeys, type StorageKey } from '@/services/storage/keys';
import type * as NonSecretStorageModule from '@/services/storage/nonSecretStorage';

export type WalletStorageBackend = {
  getString: (key: StorageKey) => string | undefined;
  setString: (key: StorageKey, value: string) => void;
  remove: (key: StorageKey) => void;
  subscribe: (key: StorageKey, listener: () => void) => () => void;
};

let storageOverride: WalletStorageBackend | null = null;

/** Dependency-injection hook for unit tests without `mock.module`. */
export function setWalletAccountStorageForTests(override: WalletStorageBackend | null): void {
  storageOverride = override;
}

function getStorageBackend(): WalletStorageBackend {
  if (storageOverride !== null) {
    return storageOverride;
  }

  // Lazy load avoids eagerly pulling `react-native-mmkv` into pure-Bun test runs.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod: typeof NonSecretStorageModule = require('@/services/storage/nonSecretStorage');

  return {
    getString: (key) => mod.nonSecretStorage.getString(key),
    setString: (key, value) => mod.nonSecretStorage.setString(key, value),
    remove: (key) => mod.nonSecretStorage.remove(key),
    subscribe: (key, listener) => mod.subscribeToStorage(key, listener),
  };
}

export type WalletSignerMode = 'vault' | 'seeker';

export type WalletAccount = {
  address: string;
  name: string;
  type: 'hd' | 'imported' | 'seeker';
  createdAt: number;
};

/**
 * Manages public wallet accounts and the active public address.
 * Modeled after Otaku's AccountsController and MultichainAccountService.
 *
 * Invariant: App state and MMKV may hold public keys and display metadata only.
 * Private keys and mnemonics NEVER enter non-secret storage.
 */
class WalletAccountService {
  getActiveAddress(): string | null {
    return getStorageBackend().getString(StorageKeys.walletActiveAddress) ?? null;
  }

  getRequiredActiveAddress(): string {
    const address = this.getActiveAddress();

    if (!address) {
      throw new Error(
        '[WalletAccountService] Active Solana wallet address is missing. Wallet must be initialized or unlocked first.'
      );
    }

    return address;
  }

  setActiveAddress(address: string): void {
    getStorageBackend().setString(StorageKeys.walletActiveAddress, address);
  }

  getAccounts(): WalletAccount[] {
    const raw = getStorageBackend().getString(StorageKeys.walletAccounts);

    if (!raw) {
      return [];
    }

    try {
      const parsed = JSON.parse(raw);

      if (!Array.isArray(parsed)) {
        console.error('[WalletAccountService] Corrupted accounts format in MMKV (expected a JSON array).');
        throw new Error(
          '[WalletAccountService] Stored accounts payload is corrupted (not a JSON array).'
        );
      }

      // SAFETY: this cache is written only by `saveAccounts` in this module.
      return parsed as WalletAccount[];
    } catch (err) {
      console.error(
        '[WalletAccountService] Failed to parse stored accounts from MMKV:',
        err instanceof Error ? err.message : String(err)
      );
      throw new Error(
        `[WalletAccountService] Failed to load accounts: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  saveAccounts(accounts: WalletAccount[]): void {
    getStorageBackend().setString(StorageKeys.walletAccounts, JSON.stringify(accounts));
  }

  addAccount(account: WalletAccount): void {
    const current = this.getAccounts();
    const exists = current.some((a) => a.address === account.address);

    if (!exists) {
      const updated = [...current, account];
      this.saveAccounts(updated);
    }

    // Automatically set as active if no active address is configured
    if (!this.getActiveAddress()) {
      this.setActiveAddress(account.address);
    }
  }

  getSignerMode(): WalletSignerMode {
    const mode = getStorageBackend().getString(StorageKeys.walletSignerMode);

    return mode === 'seeker' ? 'seeker' : 'vault';
  }

  setSignerMode(mode: WalletSignerMode): void {
    getStorageBackend().setString(StorageKeys.walletSignerMode, mode);
  }

  isSeekerConnectMode(): boolean {
    return this.getSignerMode() === 'seeker';
  }

  clear(): void {
    const storage = getStorageBackend();
    storage.remove(StorageKeys.walletActiveAddress);
    storage.remove(StorageKeys.walletAccounts);
    storage.remove(StorageKeys.walletSignerMode);
  }
}

export const walletAccountService = new WalletAccountService();

/**
 * React hook that reactively subscribes to the active Solana public address.
 * Re-renders only when the active address changes in MMKV.
 */
export function useActiveWalletAddress(): string | null {
  return useSyncExternalStore(
    (onStoreChange) => getStorageBackend().subscribe(StorageKeys.walletActiveAddress, onStoreChange),
    () => walletAccountService.getActiveAddress()
  );
}
