import * as SecureStore from 'expo-secure-store';

const SECURE_VAULT_KEY = 'otaku.vault.payload';

const SECURE_BIOMETRIC_SECRET_KEY = 'otaku.vault.biometric.secret';

export class VaultStorageError extends Error {
  readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'VaultStorageError';
    this.cause = cause;
  }
}

/**
 * Storage adapter for the encrypted vault payload and biometric secrets.
 * Delegates exclusively to hardware-backed OS Keystore via expo-secure-store.
 * The app never writes unencrypted private keys, seeds, or PINs to MMKV or plain storage.
 */
export const VaultStorage = {
  /**
   * Retrieves the raw encrypted vault string from hardware-backed secure storage.
   * Returns null if key does not exist. Throws VaultStorageError if hardware keystore fails.
   */
  async getVaultPayload(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(SECURE_VAULT_KEY);
    } catch (error) {
      console.error('[VaultStorage] Failed to read vault payload from secure store:', error);
      throw new VaultStorageError('Failed to read vault payload from secure keystore', error);
    }
  },

  /**
   * Persists the encrypted vault payload into hardware-backed secure storage.
   */
  async setVaultPayload(payload: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(SECURE_VAULT_KEY, payload);
    } catch (error) {
      console.error('[VaultStorage] Failed to persist vault payload to secure store:', error);
      throw new VaultStorageError('Failed to write vault payload to secure keystore', error);
    }
  },

  /**
   * Wipes the encrypted vault payload on wallet reset.
   */
  async clearVault(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(SECURE_VAULT_KEY);
    } catch (error) {
      console.error('[VaultStorage] Failed to delete vault payload from secure store:', error);
      throw new VaultStorageError('Failed to clear vault payload from secure keystore', error);
    }

    await this.clearBiometricSecret();
  },

  /**
   * Stores a biometric-wrapped secret in the OS keystore.
   */
  async setBiometricSecret(secret: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(SECURE_BIOMETRIC_SECRET_KEY, secret);
    } catch (error) {
      console.error('[VaultStorage] Failed to persist biometric secret to secure store:', error);
      throw new VaultStorageError('Failed to store biometric secret in secure keystore', error);
    }
  },

  /**
   * Retrieves the biometric-wrapped secret.
   * Returns null if key does not exist. Throws VaultStorageError if hardware keystore fails.
   */
  async getBiometricSecret(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(SECURE_BIOMETRIC_SECRET_KEY);
    } catch (error) {
      console.error('[VaultStorage] Failed to read biometric secret from secure store:', error);
      throw new VaultStorageError('Failed to read biometric secret from secure keystore', error);
    }
  },

  /**
   * Deletes the biometric-wrapped secret.
   */
  async clearBiometricSecret(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(SECURE_BIOMETRIC_SECRET_KEY);
    } catch (error) {
      console.error('[VaultStorage] Failed to delete biometric secret from secure store:', error);
      throw new VaultStorageError('Failed to clear biometric secret from secure keystore', error);
    }
  },
};

