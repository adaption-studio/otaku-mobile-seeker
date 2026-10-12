import { useSyncExternalStore } from 'react';

import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage, subscribeToStorage } from '@/services/storage/nonSecretStorage';

export type WalletAccount = {
  address: string;
  name: string;
  type: 'hd' | 'imported';
  createdAt: number;
};

/**
 * Manages public wallet accounts and the active public address.
 * Modeled after MetaMask's AccountsController and MultichainAccountService.
 *
 * Invariant: App state and MMKV may hold public keys and display metadata only.
 * Private keys and mnemonics NEVER enter non-secret storage.
 */
class WalletAccountService {
  getActiveAddress(): string | null {
    return nonSecretStorage.getString(StorageKeys.walletActiveAddress) ?? null;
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
    nonSecretStorage.setString(StorageKeys.walletActiveAddress, address);
  }

  getAccounts(): WalletAccount[] {
    const raw = nonSecretStorage.getString(StorageKeys.walletAccounts);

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
    } catch (err: unknown) {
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
    nonSecretStorage.setString(StorageKeys.walletAccounts, JSON.stringify(accounts));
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

  clear(): void {
    nonSecretStorage.remove(StorageKeys.walletActiveAddress);
    nonSecretStorage.remove(StorageKeys.walletAccounts);
  }
}

export const walletAccountService = new WalletAccountService();

/**
 * React hook that reactively subscribes to the active Solana public address.
 * Re-renders only when the active address changes in MMKV.
 */
export function useActiveWalletAddress(): string | null {
  return useSyncExternalStore(
    (onStoreChange) => subscribeToStorage(StorageKeys.walletActiveAddress, onStoreChange),
    () => walletAccountService.getActiveAddress()
  );
}
