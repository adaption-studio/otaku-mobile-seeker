import { describe, expect, it } from 'bun:test';
import { ed25519 } from '@noble/curves/ed25519.js';
import bs58 from 'bs58';

import {
  deriveSolanaAddressFromKeyring,
  deriveSolanaAddressFromMnemonic,
  deriveSolanaAddressFromPrivateKey,
  generateBip39Mnemonic,
  validateBip39Mnemonic,
} from '../solanaKeyDerivation';

describe('solanaKeyDerivation', () => {
  it('derives the standard Solana test vector address from BIP-39 mnemonic', () => {
    // Standard reference test vector
    const mnemonic =
      'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

    const address = deriveSolanaAddressFromMnemonic(mnemonic);

    expect(address).toBe('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk');
  });

  it('derives address correctly from KeyringData structure', () => {
    const mnemonic =
      'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

    const address = deriveSolanaAddressFromKeyring({
      type: 'HD Key Tree',
      data: {
        mnemonic,
        numberOfAccounts: 1,
        hdPath: "m/44'/501'/0'/0'",
      },
    });

    expect(address).toBe('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk');
  });

  it('derives address from a 64-byte Solana secret key', () => {
    // Generate a test 32-byte private key seed
    const seed = new Uint8Array(32);
    seed.fill(7);

    const publicKey = ed25519.getPublicKey(seed);

    // Full 64-byte keypair (seed + public key)
    const secretKey64 = new Uint8Array(64);
    secretKey64.set(seed, 0);
    secretKey64.set(publicKey, 32);

    const rawBase58 = bs58.encode(secretKey64);
    const expectedAddress = bs58.encode(publicKey);

    const derived = deriveSolanaAddressFromPrivateKey(rawBase58);

    expect(derived).toBe(expectedAddress);
  });

  it('derives address from a 32-byte private key seed in Base58', () => {
    const seed = new Uint8Array(32);
    seed.fill(42);

    const publicKey = ed25519.getPublicKey(seed);
    const rawBase58 = bs58.encode(seed);
    const expectedAddress = bs58.encode(publicKey);

    const derived = deriveSolanaAddressFromPrivateKey(rawBase58);

    expect(derived).toBe(expectedAddress);
  });

  it('derives address from Simple Key Pair KeyringData', () => {
    const seed = new Uint8Array(32);
    seed.fill(42);

    const publicKey = ed25519.getPublicKey(seed);
    const rawBase58 = bs58.encode(seed);
    const expectedAddress = bs58.encode(publicKey);

    const address = deriveSolanaAddressFromKeyring({
      type: 'Simple Key Pair',
      data: {
        numberOfAccounts: 1,
        privateKeys: [rawBase58],
      },
    });

    expect(address).toBe(expectedAddress);
  });

  it('rejects invalid mnemonic phrase with descriptive error', () => {
    expect(() => {
      deriveSolanaAddressFromMnemonic('invalid mnemonic phrase');
    }).toThrow('Invalid BIP-39 mnemonic phrase');
  });

  it('generates valid 12-word and 24-word BIP-39 mnemonics via CSPRNG', () => {
    const phrase12 = generateBip39Mnemonic(128);
    const phrase24 = generateBip39Mnemonic(256);

    expect(phrase12.split(' ')).toHaveLength(12);
    expect(phrase24.split(' ')).toHaveLength(24);
    expect(validateBip39Mnemonic(phrase12)).toBe(true);
    expect(validateBip39Mnemonic(phrase24)).toBe(true);
    expect(deriveSolanaAddressFromMnemonic(phrase12).length).toBeGreaterThan(30);
  });
});
