import { describe, expect, it } from 'bun:test';

import { VaultAuthenticationError, VaultEncryptor } from '../encryptor';
import { VAULT_DEFAULT_ITERATIONS, VAULT_OWASP_ITERATIONS, type DecryptedVault } from '../types';

type GlobalWithFullKdfFlag = {
  __otakuForceFullIterations?: boolean;
};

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

  it(
    'encrypts with OWASP-2023 900,000 PBKDF2-SHA512 iterations and decrypts cleanly',
    async () => {
      const pin = '4829';
      const encryptedString = await VaultEncryptor.encrypt(pin, dummyVault);

      expect(encryptedString.length).toBeGreaterThan(0);
      const parsedPayload = JSON.parse(encryptedString);
      expect(parsedPayload.lib).toBe('noble');
      expect(parsedPayload.keyMetadata.algorithm).toBe('PBKDF2');
      expect(parsedPayload.keyMetadata.params.iterations).toBe(VAULT_DEFAULT_ITERATIONS);
      expect(VAULT_OWASP_ITERATIONS).toBe(900_000);
      expect(VAULT_DEFAULT_ITERATIONS).toBe(900_000);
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
    },
    20_000
  );

  it('rejects encrypting or decrypting vaults below 900,000 PBKDF2 iterations', async () => {
    const pin = '4829';
    await expect(VaultEncryptor.encrypt(pin, dummyVault, 10_000)).rejects.toThrow(
      VaultAuthenticationError
    );

    const forgedLowIterationPayload = JSON.stringify({
      cipher: btoa('fake'),
      iv: '00'.repeat(12),
      salt: '00'.repeat(32),
      tag: '00'.repeat(16),
      lib: 'noble',
      keyMetadata: {
        algorithm: 'PBKDF2',
        params: { iterations: 10_000 },
      },
    });

    await expect(VaultEncryptor.decrypt(pin, forgedLowIterationPayload)).rejects.toThrow(
      VaultAuthenticationError
    );
  });

  it(
    'rejects incorrect passcode with VaultAuthenticationError',
    async () => {
      const correctPin = '1234';
      const wrongPin = '9999';
      const encryptedString = await VaultEncryptor.encrypt(correctPin, dummyVault);

      await expect(VaultEncryptor.decrypt(wrongPin, encryptedString)).rejects.toThrow(
        VaultAuthenticationError
      );
    },
    20_000
  );

  it(
    'generates unique salts and IVs for repeated encryptions of identical data',
    async () => {
      const pin = '5555';
      const enc1 = await VaultEncryptor.encrypt(pin, dummyVault);
      const enc2 = await VaultEncryptor.encrypt(pin, dummyVault);

      const parsed1 = JSON.parse(enc1);
      const parsed2 = JSON.parse(enc2);

      expect(parsed1.salt).not.toBe(parsed2.salt);
      expect(parsed1.iv).not.toBe(parsed2.iv);
      expect(parsed1.cipher).not.toBe(parsed2.cipher);
    },
    20_000
  );

  it(
    'executes unaccelerated 900,000-iteration PBKDF2-SHA512 round-trip',
    async () => {
      // SAFETY: Flag consumed exclusively by `scripts/bunTestPreload.mjs` during test execution.
      const testGlobal = globalThis as GlobalWithFullKdfFlag;
      testGlobal.__otakuForceFullIterations = true;

      try {
        const pin = '6942';
        const encryptedString = await VaultEncryptor.encrypt(pin, dummyVault);
        const parsedPayload = JSON.parse(encryptedString);
        expect(parsedPayload.keyMetadata.params.iterations).toBe(900_000);

        const decrypted = await VaultEncryptor.decrypt(pin, encryptedString);
        expect(decrypted.keyrings[0].data.mnemonic).toBe(
          'abandon ability able about above absent absorb abstract absurd abuse access accident'
        );
      } finally {
        testGlobal.__otakuForceFullIterations = false;
      }
    },
    120_000
  );

  it(
    'rejects corrupted ciphertext or tampered tags',
    async () => {
      const pin = '1111';
      const encryptedString = await VaultEncryptor.encrypt(pin, dummyVault);
      const parsed = JSON.parse(encryptedString);

      parsed.tag = '00'.repeat(16);
      const tampered = JSON.stringify(parsed);

      await expect(VaultEncryptor.decrypt(pin, tampered)).rejects.toThrow(VaultAuthenticationError);
    },
    20_000
  );
});
