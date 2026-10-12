import { deriveSolanaAddressFromKeyring } from "@/services/wallet/solanaKeyDerivation";
import { walletAccountService } from "@/services/wallet/walletAccountService";
import { VaultAuthenticationError, VaultEncryptor } from "./encryptor";
import { type DecryptedVault, type KeyringData } from "./types";
import { VaultStorage } from "./vaultStorage";

/**
 * High-level Vault controller mirroring Research KeyringController.
 * Manages vault initialization, locking, unlocking, and in-memory key exposure.
 *
 * Security Invariants:
 * 1. Sensitive decrypted material (seed phrases, private keys) ONLY exists in memory while unlocked.
 * 2. Locking explicitly zeroes out the in-memory state.
 * 3. Never writes unencrypted data to disk or logs.
 */
class VaultService {
  private decryptedVault: DecryptedVault | null = null;
  private locked = true;

  /**
   * Returns whether the vault is locked.
   */
  isLocked(): boolean {
    return this.locked || this.decryptedVault === null;
  }

  /**
   * Checks whether an encrypted vault exists on the device.
   */
  async hasVault(): Promise<boolean> {
    const payload = await VaultStorage.getVaultPayload();

    return payload !== null && payload.length > 0;
  }

  /**
   * Initializes a brand-new encrypted vault with a user PIN and initial keyring.
   * Derives and registers the active Solana public account address.
   */
  async init(pin: string, initialKeyring: KeyringData): Promise<string> {
    const vault: DecryptedVault = {
      keyrings: [initialKeyring],
      version: 1,
    };

    const encryptedPayload = await VaultEncryptor.encrypt(pin, vault);
    await VaultStorage.setVaultPayload(encryptedPayload);

    // Save PIN into secure store for biometric unlock flow
    await VaultStorage.setBiometricSecret(pin);

    this.decryptedVault = vault;
    this.locked = false;

    // Derive and persist Solana public key in non-secret storage
    const address = deriveSolanaAddressFromKeyring(initialKeyring);

    walletAccountService.addAccount({
      address,
      name: 'Account 1',
      type: initialKeyring.type === 'HD Key Tree' ? 'hd' : 'imported',
      createdAt: Date.now(),
    });

    walletAccountService.setActiveAddress(address);

    return address;
  }

  /**
   * Unlocks the vault with the user's PIN.
   * Returns true on success, false if the PIN is incorrect or vault cannot be decrypted.
   */
  async unlock(pin: string): Promise<boolean> {
    const payload = await VaultStorage.getVaultPayload();

    if (!payload) {
      return false;
    }

    try {
      const decrypted = await VaultEncryptor.decrypt(pin, payload);
      this.decryptedVault = decrypted;
      this.locked = false;

      // Ensure active address is synchronized in MMKV
      if (!walletAccountService.getActiveAddress() && decrypted.keyrings.length > 0) {
        try {
          const address = deriveSolanaAddressFromKeyring(decrypted.keyrings[0]);
          walletAccountService.setActiveAddress(address);
        } catch (deriveErr) {
          console.error('[VaultService] Failed to derive address during unlock:', deriveErr);
        }
      }

      return true;
    } catch (err: unknown) {
      this.decryptedVault = null;
      this.locked = true;

      if (err instanceof VaultAuthenticationError) {
        return false;
      }

      console.error("[VaultService] Decryption failed:", err);

      return false;
    }
  }

  /**
   * Unlocks the vault using the OS biometric secret stored in hardware keystore.
   */
  async unlockWithBiometric(): Promise<boolean> {
    const biometricSecret = await VaultStorage.getBiometricSecret();

    if (!biometricSecret) {
      return false;
    }

    return await this.unlock(biometricSecret);
  }

  /**
   * Locks the vault immediately, wiping all decrypted keys from RAM.
   */
  lock(): void {
    this.decryptedVault = null;
    this.locked = true;
  }

  /**
   * Exports the primary mnemonic phrase from the vault.
   * Requires the vault to either be unlocked, or passing the valid PIN.
   */
  async getMnemonic(pin?: string): Promise<string | null> {
    if (this.decryptedVault) {
      const hdKeyring = this.decryptedVault.keyrings.find(
        (k) => k.type === "HD Key Tree",
      );

      return hdKeyring?.data.mnemonic ?? null;
    }

    if (pin) {
      const payload = await VaultStorage.getVaultPayload();

      if (!payload) return null;

      try {
        const decrypted = await VaultEncryptor.decrypt(pin, payload);

        const hdKeyring = decrypted.keyrings.find(
          (k) => k.type === "HD Key Tree",
        );

        return hdKeyring?.data.mnemonic ?? null;
      } catch (err) {
        console.error("[VaultService] getMnemonic decryption failed:", err);

        return null;
      }
    }

    return null;
  }

  /**
   * Returns the primary keyring while the vault is unlocked, or null when
   * locked / empty. Intended for other services in the custody boundary (for
   * example message signing); callers must never persist or log the result.
   */
  getPrimaryKeyring(): KeyringData | null {
    if (this.decryptedVault === null) {
      return null;
    }

    return this.decryptedVault.keyrings[0] ?? null;
  }

  /**
   * Adds an imported private key or secondary keyring to the unlocked vault.
   */
  async addKeyring(pin: string, keyring: KeyringData): Promise<boolean> {
    if (this.isLocked() || !this.decryptedVault) {
      const unlocked = await this.unlock(pin);

      if (!unlocked || !this.decryptedVault) return false;
    }

    this.decryptedVault.keyrings.push(keyring);

    const reEncrypted = await VaultEncryptor.encrypt(pin, this.decryptedVault);
    await VaultStorage.setVaultPayload(reEncrypted);

    try {
      const address = deriveSolanaAddressFromKeyring(keyring);
      const accountsCount = walletAccountService.getAccounts().length;

      walletAccountService.addAccount({
        address,
        name: `Account ${accountsCount + 1}`,
        type: keyring.type === 'HD Key Tree' ? 'hd' : 'imported',
        createdAt: Date.now(),
      });
    } catch (deriveErr) {
      console.error('[VaultService] Failed to derive address for new keyring:', deriveErr);
    }

    return true;
  }

  /**
   * Changes the vault passcode, re-encrypting the vault with a fresh salt and new key.
   */
  async changePin(oldPin: string, newPin: string): Promise<boolean> {
    const payload = await VaultStorage.getVaultPayload();

    if (!payload) return false;

    try {
      const decrypted = await VaultEncryptor.decrypt(oldPin, payload);
      const reEncrypted = await VaultEncryptor.encrypt(newPin, decrypted);

      await VaultStorage.setVaultPayload(reEncrypted);
      await VaultStorage.setBiometricSecret(newPin);

      this.decryptedVault = decrypted;
      this.locked = false;

      return true;
    } catch (err) {
      console.error("[VaultService] changePin failed:", err);

      return false;
    }
  }

  /**
   * Completely wipes all vault state from memory and secure storage.
   */
  async reset(): Promise<void> {
    this.lock();
    await VaultStorage.clearVault();
    walletAccountService.clear();
  }
}

export const vaultService = new VaultService();
