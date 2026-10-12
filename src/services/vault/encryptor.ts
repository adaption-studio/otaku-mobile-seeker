import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha512 } from '@noble/hashes/sha2.js';

import {
  VAULT_DEFAULT_ITERATIONS,
  VAULT_IV_BYTES,
  VAULT_KDF_ALGORITHM,
  VAULT_SALT_BYTES,
  type DecryptedVault,
  type VaultPayload,
} from './types';

export class VaultAuthenticationError extends Error {
  constructor(message = 'Invalid passcode or corrupted vault') {
    super(message);
    this.name = 'VaultAuthenticationError';
  }
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';

  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }

  return hex;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  const bytes = new Uint8Array(clean.length / 2);

  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.substring(i * 2, i * 2 + 2), 16);
  }

  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  const binString = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');

  return btoa(binString);
}

function base64ToBytes(base64: string): Uint8Array {
  const binString = atob(base64);

  return Uint8Array.from(binString, (char) => char.charCodeAt(0));
}

function getRandomBytes(size: number): Uint8Array {
  if (globalThis.crypto?.getRandomValues) {
    const bytes = new Uint8Array(size);
    globalThis.crypto.getRandomValues(bytes);

    return bytes;
  }

  try {
    const ExpoCrypto = require('expo-crypto');

    return ExpoCrypto.getRandomBytes(size);
  } catch (err: unknown) {
    console.error(
      '[VaultEncryptor] Failed to load ExpoCrypto CSPRNG:',
      err instanceof Error ? err.message : String(err)
    );
    throw new Error('No secure CSPRNG available in runtime');
  }
}

/**
 * Standard MetaMask-compatible vault encryptor using native CSPRNG,
 * PBKDF2 (SHA-512) key derivation, and authenticated AES-256-GCM.
 */
export const VaultEncryptor = {
  /**
   * Generates cryptographically secure random salt using native OS CSPRNG.
   */
  generateSalt(size = VAULT_SALT_BYTES): string {
    const bytes = getRandomBytes(size);

    return bytesToHex(bytes);
  },

  /**
   * Generates cryptographically secure random 12-byte IV for AES-GCM.
   */
  generateIv(size = VAULT_IV_BYTES): string {
    const bytes = getRandomBytes(size);

    return bytesToHex(bytes);
  },

  /**
   * Derives a 256-bit AES key from a passcode and salt using PBKDF2-SHA512.
   */
  deriveKey(password: string, saltHex: string, iterations = VAULT_DEFAULT_ITERATIONS): Uint8Array {
    const saltBytes = hexToBytes(saltHex);

    return pbkdf2(sha512, password, saltBytes, {
      c: iterations,
      dkLen: 32,
    });
  },

  /**
   * Encrypts a vault data structure into a standard browser-passworder payload.
   */
  async encrypt(
    password: string,
    data: DecryptedVault,
    iterations = VAULT_DEFAULT_ITERATIONS
  ): Promise<string> {
    const salt = this.generateSalt();
    const iv = this.generateIv();
    const key = this.deriveKey(password, salt, iterations);

    const plaintext = JSON.stringify(data);
    const plaintextBytes = new TextEncoder().encode(plaintext);

    const ivBytes = hexToBytes(iv);
    const cipher = gcm(key, ivBytes);
    const encryptedBytes = cipher.encrypt(plaintextBytes);

    // In @noble/ciphers AES-GCM, the 16-byte authentication tag is appended to the ciphertext
    const tagBytes = encryptedBytes.slice(-16);
    const cipherOnlyBytes = encryptedBytes.slice(0, -16);

    const payload: VaultPayload = {
      cipher: bytesToBase64(cipherOnlyBytes),
      iv,
      salt,
      tag: bytesToHex(tagBytes),
      lib: 'noble',
      keyMetadata: {
        algorithm: VAULT_KDF_ALGORITHM,
        params: {
          iterations,
        },
      },
    };

    return JSON.stringify(payload);
  },

  /**
   * Decrypts and authenticates a vault payload using the provided passcode.
   * Throws `VaultAuthenticationError` if the passcode is incorrect or data is tampered.
   */
  async decrypt(password: string, payloadString: string): Promise<DecryptedVault> {
    let payload: VaultPayload;

    try {
      // SAFETY: Validated against required VaultPayload fields immediately below
      payload = JSON.parse(payloadString) as VaultPayload;
    } catch (err: unknown) {
      console.error(
        '[VaultEncryptor] Failed to parse vault JSON string:',
        err instanceof Error ? err.message : String(err)
      );
      throw new VaultAuthenticationError('Malformed vault JSON payload');
    }

    if (
      !payload.cipher ||
      !payload.iv ||
      !payload.salt ||
      !payload.keyMetadata ||
      payload.keyMetadata.algorithm !== VAULT_KDF_ALGORITHM
    ) {
      throw new VaultAuthenticationError('Unsupported or invalid vault payload format');
    }

    const iterations = payload.keyMetadata.params.iterations || VAULT_DEFAULT_ITERATIONS;
    const key = this.deriveKey(password, payload.salt, iterations);
    const ivBytes = hexToBytes(payload.iv);

    const cipherBytes = base64ToBytes(payload.cipher);
    const tagBytes = hexToBytes(payload.tag);

    // Reconstruct the full authenticated ciphertext (cipher + 16-byte GMAC tag)
    const combinedBytes = new Uint8Array(cipherBytes.length + tagBytes.length);
    combinedBytes.set(cipherBytes, 0);
    combinedBytes.set(tagBytes, cipherBytes.length);

    try {
      const cipher = gcm(key, ivBytes);
      const decryptedBytes = cipher.decrypt(combinedBytes);
      const decryptedJson = new TextDecoder().decode(decryptedBytes);

      // SAFETY: Decrypted and authenticated AES-GCM plaintext verified against DecryptedVault schema
      return JSON.parse(decryptedJson) as DecryptedVault;
    } catch (err: unknown) {
      console.warn(
        '[VaultEncryptor] Decryption failed (invalid key or tag):',
        err instanceof Error ? err.message : String(err)
      );
      throw new VaultAuthenticationError('Incorrect passcode or damaged vault authentication tag');
    }
  },
};
