/**
 * OWASP-2025 hardened vault types and data structures.
 * Official OWASP Password Storage Cheat Sheet floor for PBKDF2-HMAC-SHA512 is 210,000 iterations
 * (paired with hardware StrongBox/TEE HMAC pepper, AES-256-GCM sealing, and exponential lockout).
 */

export const VAULT_KDF_ALGORITHM = 'PBKDF2';

export const VAULT_OWASP_ITERATIONS = 210_000;

export const VAULT_DEFAULT_ITERATIONS = VAULT_OWASP_ITERATIONS;

export const VAULT_SALT_BYTES = 32;

export const VAULT_IV_BYTES = 12;

export class VaultLockoutError extends Error {
  readonly remainingMs: number;

  constructor(remainingMs: number) {
    const seconds = Math.max(1, Math.ceil(remainingMs / 1_000));
    super(`Too many incorrect PIN attempts. Try again in ${String(seconds)}s.`);
    this.name = 'VaultLockoutError';
    this.remainingMs = remainingMs;
  }
}

export type KeyDerivationOptions = {
  algorithm: typeof VAULT_KDF_ALGORITHM;
  params: {
    iterations: number;
  };
};

/**
 * Encrypted vault payload combining cipher, random IV, 32-byte salt,
 * 16-byte GMAC authentication tag, and KDF iteration metadata.
 */
export type VaultPayload = {
  cipher: string; // Base64-encoded AES-256-GCM ciphertext
  iv: string; // Hex-encoded 12-byte initialization vector
  salt: string; // Hex-encoded 32-byte cryptographic salt
  tag: string; // Hex-encoded 16-byte authentication tag
  lib: 'native-pbkdf2' | 'noble';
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
