/**
 * MetaMask-standard vault types and data structures.
 * Modeled after MetaMask's KeyringController and browser-passworder specifications.
 */

export const VAULT_KDF_ALGORITHM = 'PBKDF2';

export const VAULT_DEFAULT_ITERATIONS = 10_000;

export const VAULT_SALT_BYTES = 32;

export const VAULT_IV_BYTES = 12;

export type KeyDerivationOptions = {
  algorithm: typeof VAULT_KDF_ALGORITHM;
  params: {
    iterations: number;
  };
};

/**
 * Standard encrypted vault payload matching MetaMask's browser-passworder format.
 * Includes ciphertext, initialization vector, cryptographic salt, authentication tag,
 * and KDF parameters for forward and backward compatibility.
 */
export type VaultPayload = {
  cipher: string; // Base64-encoded AES-256-GCM ciphertext
  iv: string; // Hex-encoded 12-byte initialization vector
  salt: string; // Hex-encoded 32-byte cryptographic salt
  tag: string; // Hex-encoded 16-byte authentication tag
  lib: 'noble' | 'quick-crypto' | 'browser-passworder';
  keyMetadata: KeyDerivationOptions;
};

export type KeyringType = 'HD Key Tree' | 'Simple Key Pair';

export type KeyringData = {
  type: KeyringType;
  data: {
    mnemonic?: string; // 12 or 24-word BIP-39 recovery phrase
    numberOfAccounts: number;
    hdPath?: string; // Default Solana derivation path "m/44'/501'/0'/0'"
    privateKeys?: string[]; // Base58-encoded private keys for imported single keypairs
  };
};

/**
 * In-memory representation of decrypted vault contents.
 * Only held in RAM when the wallet is actively unlocked.
 */
export type DecryptedVault = {
  keyrings: KeyringData[];
  version: number;
};
