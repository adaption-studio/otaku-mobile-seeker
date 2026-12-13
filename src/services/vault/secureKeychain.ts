import { gcm } from '@noble/ciphers/aes.js';
import { sha512 } from '@noble/hashes/sha2.js';
import * as SecureStore from 'expo-secure-store';

import { nativeVaultSecurity } from '@/services/security/nativeVaultSecurity';

const SECURE_BIOMETRIC_PEPPER_KEY = 'otaku.vault.biometric.pepper.v2';

const SECURE_BIOMETRIC_CIPHER_KEY = 'otaku.vault.biometric.cipher.v2';

const HW_SEAL_PREFIX = 'hw1:';

const BIO_SEAL_PREFIX = 'bio1:';

const KEYCHAIN_DOMAIN_TAG = new TextEncoder().encode('otaku-secure-keychain-v2');

type BiometricCipherEnvelope = {
  iv: string;
  ct: string;
};

type KeychainPrivateState = {
  aesKey: Uint8Array;
};

const privates = new WeakMap<SecureKeychainBox, KeychainPrivateState>();

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';

  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }

  return hex;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  const bytes = new Uint8Array(clean.length / 2);

  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(clean.substring(i * 2, i * 2 + 2), 16);
  }

  return bytes;
}

function randomBytes(size: number): Uint8Array {
  if (globalThis.crypto?.getRandomValues) {
    const out = new Uint8Array(size);
    globalThis.crypto.getRandomValues(out);

    return out;
  }

  throw new Error('[SecureKeychain] Secure CSPRNG (crypto.getRandomValues) is unavailable');
}

function deriveKeyFromPepper(pepper: Uint8Array): Uint8Array {
  const combined = new Uint8Array(KEYCHAIN_DOMAIN_TAG.length + pepper.length);
  combined.set(KEYCHAIN_DOMAIN_TAG, 0);
  combined.set(pepper, KEYCHAIN_DOMAIN_TAG.length);

  try {
    return sha512(combined).slice(0, 32);
  } finally {
    combined.fill(0);
  }
}

/**
 * Frozen closure-isolated wrapper (`WeakMap` + `Object.freeze`) so the AES wrap
 * key is never reachable as a property on any exported object.
 */
class SecureKeychainBox {
  constructor(aesKey: Uint8Array) {
    privates.set(this, { aesKey });
    Object.freeze(this);
  }

  encryptSecret(secret: string): string {
    const state = privates.get(this);

    if (!state) {
      throw new Error('[SecureKeychain] Box state was cleared');
    }

    const iv = randomBytes(12);
    const plaintext = new TextEncoder().encode(JSON.stringify({ secret }));

    try {
      const ciphertext = gcm(state.aesKey, iv).encrypt(plaintext);

      const envelope: BiometricCipherEnvelope = {
        iv: bytesToHex(iv),
        ct: bytesToHex(ciphertext),
      };

      return JSON.stringify(envelope);
    } finally {
      iv.fill(0);
      plaintext.fill(0);
    }
  }

  decryptSecret(rawEnvelope: string): string | null {
    const state = privates.get(this);

    if (!state) {
      return null;
    }

    let envelope: BiometricCipherEnvelope;

    try {
      // SAFETY: Parsed envelope fields validated below before AES-GCM decryption.
      envelope = JSON.parse(rawEnvelope) as BiometricCipherEnvelope;
    } catch (err: unknown) {
      console.warn(
        '[SecureKeychain] Malformed biometric envelope JSON:',
        err instanceof Error ? err.message : String(err)
      );

      return null;
    }

    if (!envelope.iv || !envelope.ct) {
      return null;
    }

    const iv = hexToBytes(envelope.iv);
    const ciphertext = hexToBytes(envelope.ct);
    let plaintext: Uint8Array | null = null;

    try {
      plaintext = gcm(state.aesKey, iv).decrypt(ciphertext);
      const decoded = new TextDecoder().decode(plaintext);

      // SAFETY: AES-GCM authenticated JSON envelope containing `{ secret: string }`.
      const parsed = JSON.parse(decoded) as { secret?: string };

      return parsed.secret ?? null;
    } catch (err: unknown) {
      console.warn(
        '[SecureKeychain] Failed to unwrap biometric secret:',
        err instanceof Error ? err.message : String(err)
      );

      return null;
    } finally {
      iv.fill(0);
      ciphertext.fill(0);
      plaintext?.fill(0);
    }
  }

  wipe(): void {
    const state = privates.get(this);

    if (state) {
      state.aesKey.fill(0);
      privates.delete(this);
    }
  }
}

async function readPepperBytes(): Promise<Uint8Array | null> {
  const stored = await SecureStore.getItemAsync(SECURE_BIOMETRIC_PEPPER_KEY);

  if (!stored) {
    return null;
  }

  if (nativeVaultSecurity.isAvailable()) {
    if (!stored.startsWith(HW_SEAL_PREFIX)) {
      return null;
    }

    return hexToBytes(await nativeVaultSecurity.hardwareOpen(stored));
  }

  if (stored.startsWith(HW_SEAL_PREFIX)) {
    return null;
  }

  return hexToBytes(stored);
}

async function createAndPersistBox(): Promise<SecureKeychainBox> {
  const pepper = randomBytes(32);

  try {
    const pepperHex = bytesToHex(pepper);

    const toStore = nativeVaultSecurity.isAvailable()
      ? await nativeVaultSecurity.hardwareSeal(pepperHex)
      : pepperHex;

    await SecureStore.setItemAsync(SECURE_BIOMETRIC_PEPPER_KEY, toStore);

    return new SecureKeychainBox(deriveKeyFromPepper(pepper));
  } finally {
    pepper.fill(0);
  }
}

async function loadExistingBox(): Promise<SecureKeychainBox | null> {
  const pepper = await readPepperBytes();

  if (!pepper) {
    return null;
  }

  try {
    return new SecureKeychainBox(deriveKeyFromPepper(pepper));
  } finally {
    pepper.fill(0);
  }
}

/**
 * Double-encrypted, kernel-biometric-bound keychain storage:
 * 1. Inner layer: AES-256-GCM using a 32-byte CSPRNG per-install pepper sealed
 *    in AndroidKeyStore (`hw1:`) inside a frozen `WeakMap` closure.
 * 2. Outer layer (on Android): `AndroidKeyStore` RSA-OAEP + AES-GCM `bio1:`
 *    envelope requiring `AUTH_BIOMETRIC_STRONG` + `BiometricPrompt.CryptoObject`
 *    kernel authentication before private-key decryption can occur.
 */
export const SecureKeychain = {
  async setBiometricSecret(secret: string): Promise<void> {
    const box = (await loadExistingBox()) ?? (await createAndPersistBox());

    try {
      const wrapped = box.encryptSecret(secret);

      const toStore = nativeVaultSecurity.isAvailable()
        ? await nativeVaultSecurity.biometricSeal(wrapped)
        : wrapped;

      await SecureStore.setItemAsync(SECURE_BIOMETRIC_CIPHER_KEY, toStore);
    } finally {
      box.wipe();
    }
  },

  async getBiometricSecret(
    promptTitle = 'Unlock Otaku',
    cancelLabel = 'Use PIN'
  ): Promise<string | null> {
    const box = await loadExistingBox();

    if (!box) {
      return null;
    }

    try {
      const storedCipher = await SecureStore.getItemAsync(SECURE_BIOMETRIC_CIPHER_KEY);

      if (!storedCipher) {
        return null;
      }

      let rawEnvelope: string | null;

      if (nativeVaultSecurity.isAvailable()) {
        if (!storedCipher.startsWith(BIO_SEAL_PREFIX)) {
          return null;
        }

        rawEnvelope = await nativeVaultSecurity.biometricOpen(
          storedCipher,
          promptTitle,
          cancelLabel
        );
      } else if (storedCipher.startsWith(BIO_SEAL_PREFIX)) {
        rawEnvelope = null;
      } else {
        rawEnvelope = storedCipher;
      }

      if (!rawEnvelope) {
        return null;
      }

      return box.decryptSecret(rawEnvelope);
    } finally {
      box.wipe();
    }
  },

  async hasBiometricSecret(): Promise<boolean> {
    const storedCipher = await SecureStore.getItemAsync(SECURE_BIOMETRIC_CIPHER_KEY);

    return Boolean(storedCipher);
  },

  async clearBiometricSecret(): Promise<void> {
    await nativeVaultSecurity.clearBiometricKey();
    await SecureStore.deleteItemAsync(SECURE_BIOMETRIC_CIPHER_KEY);
    await SecureStore.deleteItemAsync(SECURE_BIOMETRIC_PEPPER_KEY);
  },
};
