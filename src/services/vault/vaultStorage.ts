import * as SecureStore from 'expo-secure-store';

import { nativeVaultSecurity } from '@/services/security/nativeVaultSecurity';

const SECURE_VAULT_KEY = 'otaku.vault.payload';

const SECURE_VAULT_BACKUP_KEY = 'otaku.vault.payload.backup';

const SECURE_VAULT_BACKUP_TEMP_KEY = 'otaku.vault.payload.backup.temp';

const HW_SEAL_PREFIX = 'hw1:';

export class VaultStorageError extends Error {
  readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'VaultStorageError';
    this.cause = cause;
  }
}

async function readRawVaultSlot(): Promise<string | null> {
  const primary = await SecureStore.getItemAsync(SECURE_VAULT_KEY);

  if (primary) {
    return primary;
  }

  const backup = await SecureStore.getItemAsync(SECURE_VAULT_BACKUP_KEY);

  if (backup) {
    return backup;
  }

  return await SecureStore.getItemAsync(SECURE_VAULT_BACKUP_TEMP_KEY);
}

/**
 * Hardware-backed storage adapter for the encrypted vault payload.
 * Requires AndroidKeyStore StrongBox/TEE (`hw1:`) envelope sealing whenever
 * native hardware security is active (no unsealed downgrade allowed) and
 * maintains two-slot atomic backup rotation (`PRIMARY` -> `BACKUP` -> `BACKUP_TEMP`).
 */
export const VaultStorage = {
  /**
   * Retrieves the unsealed encrypted vault JSON string from hardware keystore.
   */
  async getVaultPayload(): Promise<string | null> {
    try {
      const raw = await readRawVaultSlot();

      if (!raw) {
        return null;
      }

      if (nativeVaultSecurity.isAvailable()) {
        if (!raw.startsWith(HW_SEAL_PREFIX)) {
          throw new VaultStorageError('Refusing unsealed vault payload on hardware-backed device');
        }

        return await nativeVaultSecurity.hardwareOpen(raw);
      }

      if (raw.startsWith(HW_SEAL_PREFIX)) {
        throw new VaultStorageError('Hardware-sealed vault requires native security module');
      }

      return raw;
    } catch (error: unknown) {
      if (error instanceof VaultStorageError) {
        throw error;
      }

      console.error('[VaultStorage] Failed to read vault payload from secure store:', error);
      throw new VaultStorageError('Failed to read vault payload from secure keystore', error);
    }
  },

  /**
   * Persists the encrypted vault payload with StrongBox/TEE sealing and
   * two-slot atomic backup rotation.
   */
  async setVaultPayload(payload: string): Promise<void> {
    try {
      const isHwAvailable = nativeVaultSecurity.isAvailable();
      const toStore = isHwAvailable ? await nativeVaultSecurity.hardwareSeal(payload) : payload;
      const existingBackup = await SecureStore.getItemAsync(SECURE_VAULT_BACKUP_KEY);

      if (!isHwAvailable && existingBackup === toStore) {
        await SecureStore.setItemAsync(SECURE_VAULT_KEY, toStore);

        return;
      }

      if (existingBackup) {
        await SecureStore.setItemAsync(SECURE_VAULT_BACKUP_TEMP_KEY, existingBackup);
      }

      await SecureStore.setItemAsync(SECURE_VAULT_KEY, toStore);
      await SecureStore.setItemAsync(SECURE_VAULT_BACKUP_KEY, toStore);

      if (existingBackup) {
        await SecureStore.deleteItemAsync(SECURE_VAULT_BACKUP_TEMP_KEY);
      }
    } catch (error: unknown) {
      console.error('[VaultStorage] Failed to persist vault payload to secure store:', error);
      throw new VaultStorageError('Failed to write vault payload to secure keystore', error);
    }
  },

  /**
   * Wipes the encrypted vault payload and atomic backup slots on wallet reset.
   */
  async clearVault(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(SECURE_VAULT_KEY);
      await SecureStore.deleteItemAsync(SECURE_VAULT_BACKUP_KEY);
      await SecureStore.deleteItemAsync(SECURE_VAULT_BACKUP_TEMP_KEY);
    } catch (error: unknown) {
      console.error('[VaultStorage] Failed to delete vault payload from secure store:', error);
      throw new VaultStorageError('Failed to clear vault payload from secure keystore', error);
    }
  },
};
