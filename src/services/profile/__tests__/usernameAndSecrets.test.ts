import { ed25519 } from '@noble/curves/ed25519.js';
import bs58 from 'bs58';
import { describe, expect, it } from 'bun:test';

import {
  isValidUsername,
  normalizeUsernameInput,
} from '@/features/profile/domain/usernameValidation';
import {
  DEFAULT_SOLANA_DERIVATION_PATH,
  deriveSlip10KeypairFromMnemonic,
  deriveSolanaAddressFromMnemonic,
  generateBip39Mnemonic,
} from '@/services/wallet/solanaKeyDerivation';

describe('username validation', () => {
  it('normalizes leading @ and enforces 3-14 alphanumeric/underscore limit', () => {
    expect(normalizeUsernameInput('  @otaku_seeker  ')).toBe('otaku_seeker');
    expect(normalizeUsernameInput('@abcdefghijklmnop')).toBe('abcdefghijklmn');

    expect(isValidUsername('otaku_01')).toBe(true);
    expect(isValidUsername('ab')).toBe(false);
    expect(isValidUsername('bad-name!')).toBe(false);
    expect(isValidUsername('too_long_username_15')).toBe(false);
  });
});

describe('mnemonic and Base58 private key derivation', () => {
  it('derives a valid 64-byte Solana secret key matching the wallet address', () => {
    const mnemonic = generateBip39Mnemonic(128);

    const expectedAddress = deriveSolanaAddressFromMnemonic(
      mnemonic,
      DEFAULT_SOLANA_DERIVATION_PATH,
    );

    const { privateKey, publicKey } = deriveSlip10KeypairFromMnemonic(
      mnemonic,
      DEFAULT_SOLANA_DERIVATION_PATH,
    );

    const secretKey64 = new Uint8Array(64);
    secretKey64.set(privateKey, 0);
    secretKey64.set(publicKey, 32);

    const encodedSecret = bs58.encode(secretKey64);
    const decoded = bs58.decode(encodedSecret);

    expect(decoded).toHaveLength(64);
    expect(bs58.encode(ed25519.getPublicKey(decoded.slice(0, 32)))).toBe(expectedAddress);
  });
});
