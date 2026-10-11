import { describe, expect, it } from 'bun:test';

import { VaultEncryptor, VaultAuthenticationError } from '../encryptor';
import { type DecryptedVault } from '../types';

describe('VaultEncryptor', () => {
  const dummyVault: DecryptedVault = {
    keyrings: [
      {
        type: 'HD Key Tree',
        data: {
          mnemonic:
            'abandon ability able about above absent absorb abstract absurd abuse access accident',
          numberOfAccounts: 1,
          hdPath: "m/44'/501'/0'/0'",
        },
      },
    ],
    version: 1,
  };

  it('encrypts and decrypts vault data with the correct passcode', async () => {
    const pin = '4829';
    const encryptedString = await VaultEncryptor.encrypt(pin, dummyVault);

    expect(encryptedString.length).toBeGreaterThan(0);
    const parsedPayload = JSON.parse(encryptedString);
    expect(parsedPayload.lib).toBe('noble');
    expect(parsedPayload.keyMetadata.algorithm).toBe('PBKDF2');
    expect(parsedPayload.cipher).toBeDefined();
    expect(parsedPayload.salt).toBeDefined();
    expect(parsedPayload.iv).toBeDefined();
    expect(parsedPayload.tag).toBeDefined();

    const decrypted = await VaultEncryptor.decrypt(pin, encryptedString);
    expect(decrypted.version).toBe(1);
    expect(decrypted.keyrings.length).toBe(1);
    expect(decrypted.keyrings[0].data.mnemonic).toBe(
      'abandon ability able about above absent absorb abstract absurd abuse access accident'
    );
  });

  it('rejects incorrect passcode with VaultAuthenticationError', async () => {
    const correctPin = '1234';
    const wrongPin = '9999';
    const encryptedString = await VaultEncryptor.encrypt(correctPin, dummyVault);

    expect(VaultEncryptor.decrypt(wrongPin, encryptedString)).rejects.toThrow(
      VaultAuthenticationError
    );
  });

  it('generates unique salts and IVs for repeated encryptions of identical data', async () => {
    const pin = '5555';
    const enc1 = await VaultEncryptor.encrypt(pin, dummyVault);
    const enc2 = await VaultEncryptor.encrypt(pin, dummyVault);

    const parsed1 = JSON.parse(enc1);
    const parsed2 = JSON.parse(enc2);

    expect(parsed1.salt).not.toBe(parsed2.salt);
    expect(parsed1.iv).not.toBe(parsed2.iv);
    expect(parsed1.cipher).not.toBe(parsed2.cipher);
  });

  it('rejects corrupted ciphertext or tampered tags', async () => {
    const pin = '1111';
    const encryptedString = await VaultEncryptor.encrypt(pin, dummyVault);
    const parsed = JSON.parse(encryptedString);

    // Tamper with tag
    parsed.tag = '00'.repeat(16);
    const tampered = JSON.stringify(parsed);

    expect(VaultEncryptor.decrypt(pin, tampered)).rejects.toThrow(VaultAuthenticationError);
  });
});
