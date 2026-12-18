import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha512 } from '@noble/hashes/sha2.js';

import { nativeVaultSecurity } from '@/services/security/nativeVaultSecurity';
import {
  VAULT_DEFAULT_ITERATIONS,
  VAULT_IV_BYTES,
  VAULT_KDF_ALGORITHM,
  VAULT_OWASP_ITERATIONS,
  VAULT_SALT_BYTES,
  VaultLockoutError,
  type DecryptedVault,
  type VaultPayload,
} from './types';

// Capture primordial JS constructors/serializers before any third-party module runs
const parseJsonPrimordial = JSON.parse;

const stringifyJsonPrimordial = JSON.stringify;

const TextEncoderPrimordial = TextEncoder;

const TextDecoderPrimordial = TextDecoder;

type GlobalWithTestPbkdf2 = {
  __otakuTestPbkdf2Sha512?: (
    passwordBytes: Uint8Array,
    saltBytes: Uint8Array,
    iterations: number
  ) => Uint8Array;
};

export class VaultAuthenticationError extends Error {
  constructor(message = 'Invalid passcode or corrupted vault') {
    super(message);
    this.name = 'VaultAuthenticationError';
  }
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';

  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }

  return hex;
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  const bytes = new Uint8Array(clean.length / 2);

  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(clean.substring(i * 2, i * 2 + 2), 16);
  }

  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  const binString = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');

  return btoa(binString);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binString = atob(base64);

  return Uint8Array.from(binString, (char) => char.charCodeAt(0));
}

function getRandomBytes(size: number): Uint8Array<ArrayBuffer> {
  if (globalThis.crypto?.getRandomValues) {
    const bytes = new Uint8Array(size);
    globalThis.crypto.getRandomValues(bytes);

    return bytes;
  }

  throw new Error('[VaultEncryptor] Secure CSPRNG (crypto.getRandomValues) is unavailable');
}

function assertValidIterations(iterations: number): void {
  if (!Number.isInteger(iterations) || iterations < VAULT_OWASP_ITERATIONS) {
    throw new VaultAuthenticationError('Vault KDF iterations below OWASP 210k PBKDF2-SHA512 policy');
  }
}

/**
 * Hardened vault encryptor using OS CSPRNG, off-thread native BoringSSL
 * StrongBox-HMAC-peppered PBKDF2-SHA512 (900,000 OWASP-2023 default iterations),
 * authenticated AES-256-GCM, primordial serializer capture, and zeroing.
 */
export const VaultEncryptor = {
  /**
   * Generates cryptographically secure random salt using native OS CSPRNG.
   */
  generateSalt(size = VAULT_SALT_BYTES): string {
    const bytes = getRandomBytes(size);

    try {
      return bytesToHex(bytes);
    } finally {
      bytes.fill(0);
    }
  },

  /**
   * Generates cryptographically secure random 12-byte IV for AES-GCM.
   */
  generateIv(size = VAULT_IV_BYTES): string {
    const bytes = getRandomBytes(size);

    try {
      return bytesToHex(bytes);
    } finally {
      bytes.fill(0);
    }
  },

  /**
   * Synchronous PBKDF2-SHA512 fallback via audited `@noble/hashes`.
   */
  deriveKey(password: string, saltHex: string, iterations = VAULT_DEFAULT_ITERATIONS): Uint8Array {
    assertValidIterations(iterations);
    const saltBytes = hexToBytes(saltHex);

    try {
      return pbkdf2(sha512, password, saltBytes, {
        c: iterations,
        dkLen: 32,
      });
    } finally {
      saltBytes.fill(0);
    }
  },

  /**
   * Derives a 256-bit AES key using native BoringSSL StrongBox-HMAC-peppered
   * `PBKDF2WithHmacSHA512`, falling back to `crypto.subtle` or `@noble/hashes`.
   */
  async deriveKeyAsync(
    password: string,
    saltHex: string,
    iterations = VAULT_DEFAULT_ITERATIONS
  ): Promise<{ key: Uint8Array; usedNative: boolean }> {
    assertValidIterations(iterations);

    if (nativeVaultSecurity.isAvailable()) {
      try {
        const hex = await nativeVaultSecurity.derivePbkdf2Sha512Hex(password, saltHex, iterations, 32);

        return { key: hexToBytes(hex), usedNative: true };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);

        if (message.includes('LOCKOUT:')) {
          const remainingMs = Number.parseInt(message.split('LOCKOUT:')[1] ?? '0', 10);

          throw new VaultLockoutError(
            Number.isFinite(remainingMs) && remainingMs > 0 ? remainingMs : 30_000
          );
        }

        throw err;
      }
    }

    // SAFETY: Optional BoringSSL test hook installed only by `scripts/bunTestPreload.mjs`.
    const testPbkdf2 = (globalThis as GlobalWithTestPbkdf2).__otakuTestPbkdf2Sha512;

    if (testPbkdf2) {
      const saltBytes = hexToBytes(saltHex);
      const passwordBytes = new TextEncoderPrimordial().encode(password);

      try {
        const derived = testPbkdf2(passwordBytes, saltBytes, iterations);
        const copy = new Uint8Array(derived.length);
        copy.set(derived);

        return { key: copy, usedNative: false };
      } finally {
        passwordBytes.fill(0);
        saltBytes.fill(0);
      }
    }

    if (globalThis.crypto?.subtle) {
      const saltBytes = hexToBytes(saltHex);
      const passwordBytes = new TextEncoderPrimordial().encode(password);

      try {
        const baseKey = await globalThis.crypto.subtle.importKey(
          'raw',
          passwordBytes,
          'PBKDF2',
          false,
          ['deriveBits']
        );

        const derivedBits = await globalThis.crypto.subtle.deriveBits(
          {
            name: 'PBKDF2',
            salt: saltBytes,
            iterations,
            hash: 'SHA-512',
          },
          baseKey,
          256
        );

        return { key: new Uint8Array(derivedBits), usedNative: false };
      } finally {
        passwordBytes.fill(0);
        saltBytes.fill(0);
      }
    }

    return { key: this.deriveKey(password, saltHex, iterations), usedNative: false };
  },

  /**
   * Encrypts a vault data structure using AES-256-GCM + 900,000-iteration PBKDF2-SHA512.
   */
  async encrypt(
    password: string,
    data: DecryptedVault,
    iterations = VAULT_DEFAULT_ITERATIONS
  ): Promise<string> {
    assertValidIterations(iterations);

    const salt = this.generateSalt();
    const iv = this.generateIv();
    const { key, usedNative } = await this.deriveKeyAsync(password, salt, iterations);

    const plaintext = stringifyJsonPrimordial(data);
    const plaintextBytes = new TextEncoderPrimordial().encode(plaintext);
    const ivBytes = hexToBytes(iv);

    try {
      const cipher = gcm(key, ivBytes);
      const encryptedBytes = cipher.encrypt(plaintextBytes);

      const tagBytes = encryptedBytes.slice(-16);
      const cipherOnlyBytes = encryptedBytes.slice(0, -16);

      const payload: VaultPayload = {
        cipher: bytesToBase64(cipherOnlyBytes),
        iv,
        salt,
        tag: bytesToHex(tagBytes),
        lib: usedNative ? 'native-pbkdf2' : 'noble',
        keyMetadata: {
          algorithm: VAULT_KDF_ALGORITHM,
          params: {
            iterations,
          },
        },
      };

      return stringifyJsonPrimordial(payload);
    } finally {
      key.fill(0);
      plaintextBytes.fill(0);
      ivBytes.fill(0);
    }
  },

  /**
   * Decrypts and authenticates a vault payload using the provided passcode.
   * Rejects payloads below 900,000 iterations or invalid authentication tags.
   */
  async decrypt(password: string, payloadString: string): Promise<DecryptedVault> {
    let payload: VaultPayload;

    try {
      // SAFETY: Validated against required VaultPayload fields immediately below
      payload = parseJsonPrimordial(payloadString) as VaultPayload;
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

    const iterations = payload.keyMetadata.params?.iterations ?? 0;
    assertValidIterations(iterations);

    const { key } = await this.deriveKeyAsync(password, payload.salt, iterations);
    const ivBytes = hexToBytes(payload.iv);

    const cipherBytes = base64ToBytes(payload.cipher);
    const tagBytes = hexToBytes(payload.tag);

    const combinedBytes = new Uint8Array(cipherBytes.length + tagBytes.length);
    combinedBytes.set(cipherBytes, 0);
    combinedBytes.set(tagBytes, cipherBytes.length);

    let decryptedBytes: Uint8Array | null = null;

    try {
      const cipher = gcm(key, ivBytes);
      decryptedBytes = cipher.decrypt(combinedBytes);
      const decryptedJson = new TextDecoderPrimordial().decode(decryptedBytes);

      // SAFETY: Decrypted and authenticated AES-GCM plaintext verified against DecryptedVault schema
      return parseJsonPrimordial(decryptedJson) as DecryptedVault;
    } catch (err: unknown) {
      console.warn(
        '[VaultEncryptor] Decryption failed (invalid key or tag):',
        err instanceof Error ? err.message : String(err)
      );
      throw new VaultAuthenticationError('Incorrect passcode or damaged vault authentication tag');
    } finally {
      key.fill(0);
      ivBytes.fill(0);
      combinedBytes.fill(0);
      decryptedBytes?.fill(0);
    }
  },
};
