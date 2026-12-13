import { ed25519 } from '@noble/curves/ed25519.js';
import { hmac } from '@noble/hashes/hmac.js';
import { sha512 } from '@noble/hashes/sha2.js';
import {
  entropyToMnemonic,
  mnemonicToSeedSync,
  validateMnemonic,
} from '@scure/bip39';
import { wordlist as englishWordlist } from '@scure/bip39/wordlists/english.js';
import bs58 from 'bs58';

import type { KeyringData } from '@/services/vault/types';

/** Standard Solana BIP-44 derivation path */
export const DEFAULT_SOLANA_DERIVATION_PATH = "m/44'/501'/0'/0'";

/**
 * Generates a cryptographically secure 12-word (128-bit) or 24-word (256-bit)
 * English BIP-39 mnemonic using hardware/OS CSPRNG (`globalThis.crypto.getRandomValues`,
 * wired to `expo-crypto` in `shim.js`) and wipes raw entropy bytes immediately
 * after encoding (Otaku vault hygiene).
 */
export function generateBip39Mnemonic(strength: 128 | 256 = 128): string {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error('[SolanaKeyDerivation] Secure CSPRNG (crypto.getRandomValues) is unavailable');
  }

  const entropy = new Uint8Array(strength / 8);

  try {
    globalThis.crypto.getRandomValues(entropy);

    return entropyToMnemonic(entropy, englishWordlist);
  } finally {
    entropy.fill(0);
  }
}

/**
 * Normalizes whitespace and validates a 12-to-24-word English BIP-39 mnemonic
 * phrase and its SHA-256 checksum.
 */
export function validateBip39Mnemonic(mnemonic: string): boolean {
  const normalized = mnemonic.trim().replace(/\s+/g, ' ');

  if (!normalized) {
    return false;
  }

  return validateMnemonic(normalized, englishWordlist);
}

const ED25519_SEED_KEY = new TextEncoder().encode('ed25519 seed');

const HARDENED_OFFSET = 0x80000000;

/**
 * Derives master key and chain code from 512-bit seed per SLIP-0010 specification.
 */
function getMasterKeyFromSeed(seed: Uint8Array) {
  const i = hmac(sha512, ED25519_SEED_KEY, seed);

  return {
    key: i.slice(0, 32),
    chainCode: i.slice(32, 64),
  };
}

/**
 * Derives hardened child key from parent key and chain code per SLIP-0010 specification.
 */
function getChildKey(parentKey: Uint8Array, parentChainCode: Uint8Array, index: number) {
  const data = new Uint8Array(37);
  data[0] = 0x00;
  data.set(parentKey, 1);

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  view.setUint32(33, index, false);

  const i = hmac(sha512, parentChainCode, data);

  return {
    key: i.slice(0, 32),
    chainCode: i.slice(32, 64),
  };
}

/**
 * Derives 32-byte Ed25519 private key seed along a hardened SLIP-0010 path.
 */
export function deriveSlip10PrivateKey(seed: Uint8Array, path: string): Uint8Array {
  const segments = path
    .toLowerCase()
    .replace(/^m\//, '')
    .split('/')
    .filter(Boolean);

  let current = getMasterKeyFromSeed(seed);

  for (const segment of segments) {
    const isHardened = segment.endsWith("'") || segment.endsWith('h');

    if (!isHardened) {
      throw new Error(
        `[SolanaKeyDerivation] SLIP-0010 Ed25519 only supports hardened child derivation. Segment "${segment}" is not hardened.`
      );
    }

    const indexNumber = parseInt(segment.replace(/['h]/g, ''), 10);

    if (Number.isNaN(indexNumber)) {
      throw new Error(`[SolanaKeyDerivation] Invalid path segment: ${segment}`);
    }

    const childIndex = indexNumber + HARDENED_OFFSET;

    current = getChildKey(current.key, current.chainCode, childIndex);
  }

  return current.key;
}

/**
 * Derives a Base58-encoded Solana address from a 12 or 24-word BIP-39 mnemonic.
 */
export function deriveSolanaAddressFromMnemonic(
  mnemonic: string,
  hdPath = DEFAULT_SOLANA_DERIVATION_PATH
): string {
  const normalized = mnemonic.trim().replace(/\s+/g, ' ');

  if (!validateBip39Mnemonic(normalized)) {
    throw new Error('[SolanaKeyDerivation] Invalid BIP-39 mnemonic phrase');
  }

  const seed = mnemonicToSeedSync(normalized);

  try {
    const privateKey = deriveSlip10PrivateKey(seed, hdPath);

    try {
      const publicKey = ed25519.getPublicKey(privateKey);

      return bs58.encode(publicKey);
    } finally {
      privateKey.fill(0);
    }
  } finally {
    seed.fill(0);
  }
}

/**
 * Derives the Ed25519 keypair (32-byte private key seed + 32-byte public key)
 * from a BIP-39 mnemonic. Used by the message-signing boundary.
 */
export function deriveSlip10KeypairFromMnemonic(
  mnemonic: string,
  hdPath = DEFAULT_SOLANA_DERIVATION_PATH
) {
  const normalized = mnemonic.trim().replace(/\s+/g, ' ');

  if (!validateBip39Mnemonic(normalized)) {
    throw new Error('[SolanaKeyDerivation] Invalid BIP-39 mnemonic phrase');
  }

  const seed = mnemonicToSeedSync(normalized);

  try {
    const privateKey = deriveSlip10PrivateKey(seed, hdPath);

    return { privateKey, publicKey: ed25519.getPublicKey(privateKey) };
  } finally {
    seed.fill(0);
  }
}

/**
 * Parses a Base58 or Hex private key into its 32-byte Ed25519 seed.
 * Accepts Solana 64-byte keypairs (returns the leading 32-byte seed) and raw
 * 32-byte seeds.
 */
export function parsePrivateKeyBytes(rawKey: string): Uint8Array {
  const trimmed = rawKey.trim();

  try {
    const decoded = bs58.decode(trimmed);

    if (decoded.length === 64) {
      return decoded.slice(0, 32);
    }

    if (decoded.length === 32) {
      return decoded;
    }
  } catch {
    // Fall through to hex.
  }

  const hex = trimmed.startsWith('0x') ? trimmed.slice(2) : trimmed;

  if (/^[0-9a-fA-F]+$/.test(hex) && hex.length % 2 === 0) {
    const bytes = new Uint8Array(hex.length / 2);

    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    }

    if (bytes.length === 64) {
      return bytes.slice(0, 32);
    }

    if (bytes.length === 32) {
      return bytes;
    }
  }

  throw new Error('[SolanaKeyDerivation] Invalid Solana private key format');
}

/**
 * Derives a Base58-encoded Solana address from a KeyringData structure.
 */
export function deriveSolanaAddressFromPrivateKey(rawKey: string): string {
  const trimmed = rawKey.trim();

  // 1. Try Base58 format (Standard Solana CLI / web3.js format)
  try {
    const decoded = bs58.decode(trimmed);

    if (decoded.length === 64) {
      // In Solana 64-byte secret key format, the last 32 bytes are the public key
      const pubKey = decoded.slice(32);

      return bs58.encode(pubKey);
    }

    if (decoded.length === 32) {
      // 32-byte private key seed: derive public key via Ed25519
      const pubKey = ed25519.getPublicKey(decoded);

      return bs58.encode(pubKey);
    }
  } catch {
    // Fall through to hex check
  }

  // 2. Try Hex format
  const hex = trimmed.startsWith('0x') ? trimmed.slice(2) : trimmed;

  if (/^[0-9a-fA-F]+$/.test(hex)) {
    const bytes = new Uint8Array(hex.length / 2);

    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    }

    if (bytes.length === 64) {
      const pubKey = bytes.slice(32);

      return bs58.encode(pubKey);
    }

    if (bytes.length === 32) {
      const pubKey = ed25519.getPublicKey(bytes);

      return bs58.encode(pubKey);
    }
  }

  throw new Error('[SolanaKeyDerivation] Invalid Solana private key format (expected 32 or 64 bytes Base58/Hex)');
}

/**
 * Derives the primary Solana public key / address from a KeyringData structure.
 */
export function deriveSolanaAddressFromKeyring(keyring: KeyringData): string {
  if (keyring.type === 'HD Key Tree') {
    const mnemonic = keyring.data.mnemonic;

    if (!mnemonic) {
      throw new Error('[SolanaKeyDerivation] HD Key Tree missing mnemonic phrase');
    }

    const path = keyring.data.hdPath || DEFAULT_SOLANA_DERIVATION_PATH;

    return deriveSolanaAddressFromMnemonic(mnemonic, path);
  }

  if (keyring.type === 'Simple Key Pair') {
    const key = keyring.data.privateKeys?.[0];

    if (!key) {
      throw new Error('[SolanaKeyDerivation] Simple Key Pair missing private key');
    }

    return deriveSolanaAddressFromPrivateKey(key);
  }

  throw new Error('[SolanaKeyDerivation] Unsupported keyring type');
}
