import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

const secureStoreMock = new Map<string, string>();

mock.module('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStoreMock.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secureStoreMock.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secureStoreMock.delete(key);
  },
}));

const nonSecretStoreMock = new Map<string, string>();

type GlobalWithTestPbkdf2 = {
  __otakuTestPbkdf2Sha512?: (
    passwordBytes: Uint8Array,
    saltBytes: Uint8Array,
    iterations: number
  ) => Uint8Array;
};

mock.module('@/services/storage/nonSecretStorage', () => ({
  nonSecretStorage: {
    getString: (key: string) => nonSecretStoreMock.get(key),
    setString: (key: string, val: string) => {
      nonSecretStoreMock.set(key, val);
    },
    remove: (key: string) => {
      nonSecretStoreMock.delete(key);
    },
  },
  subscribeToStorage: () => () => {},
}));

describe('VaultService', () => {
  let vaultService: typeof import('../vaultService').vaultService;
  let PinRateLimiter: typeof import('../pinRateLimiter').PinRateLimiter;
  let VaultLockoutError: typeof import('../pinRateLimiter').VaultLockoutError;
  let setNativeVaultSecurityForTests: typeof import('@/services/security/nativeVaultSecurity').setNativeVaultSecurityForTests;

  beforeEach(async () => {
    secureStoreMock.clear();
    nonSecretStoreMock.clear();
    const nativeMod = await import('@/services/security/nativeVaultSecurity');
    setNativeVaultSecurityForTests = nativeMod.setNativeVaultSecurityForTests;
    setNativeVaultSecurityForTests(null);

    const rateMod = await import('../pinRateLimiter');
    PinRateLimiter = rateMod.PinRateLimiter;
    VaultLockoutError = rateMod.VaultLockoutError;

    const mod = await import('../vaultService');
    vaultService = mod.vaultService;
    vaultService.lock();
  });

  afterEach(() => {
    setNativeVaultSecurityForTests?.(null);
  });

  const dummyKeyring = {
    type: 'HD Key Tree' as const,
    data: {
      mnemonic:
        'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      numberOfAccounts: 1,
      hdPath: "m/44'/501'/0'/0'",
    },
  };

  it(
    'initializes and unlocks the vault with the user PIN and registers active Solana address',
    async () => {
      const pin = '1234';
      await vaultService.init(pin, dummyKeyring);

      expect(vaultService.isLocked()).toBe(false);
      expect(await vaultService.hasVault()).toBe(true);

      const mnemonic = await vaultService.getMnemonic();
      expect(mnemonic).toBe(
        'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
      );

      const { walletAccountService } = await import('@/services/wallet/walletAccountService');
      expect(walletAccountService.getActiveAddress()).toBe(
        'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk'
      );
      expect(walletAccountService.getAccounts()).toHaveLength(1);
      expect(walletAccountService.getAccounts()[0].address).toBe(
        'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk'
      );
    },
    20_000
  );

  it(
    'never stores the plaintext PIN in SecureStore and double-encrypts biometric secrets',
    async () => {
      const pin = '8426';
      await vaultService.init(pin, dummyKeyring, { enableBiometric: true });

      for (const storedValue of secureStoreMock.values()) {
        expect(storedValue).not.toContain(pin);
      }

      expect(secureStoreMock.has('otaku.vault.biometric.pepper.v2')).toBe(true);
      expect(secureStoreMock.has('otaku.vault.biometric.cipher.v2')).toBe(true);
      expect(secureStoreMock.has('otaku.vault.biometric.secret')).toBe(false);
    },
    20_000
  );

  it(
    'omits biometric secret enrollment when passcode-only mode is selected',
    async () => {
      await vaultService.init('4321', dummyKeyring, { enableBiometric: false });
      vaultService.lock();

      expect(await vaultService.unlockWithBiometric()).toBe(false);
      expect(secureStoreMock.has('otaku.vault.biometric.cipher.v2')).toBe(false);
    },
    20_000
  );

  it(
    'wipes decrypted keys from RAM on lock without mutating caller keyring fixture',
    async () => {
      const pin = '4321';
      await vaultService.init(pin, dummyKeyring);

      expect(vaultService.isLocked()).toBe(false);
      vaultService.lock();

      expect(vaultService.isLocked()).toBe(true);
      expect(await vaultService.getMnemonic()).toBe(null);
      expect(dummyKeyring.data.mnemonic).toBe(
        'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
      );
    },
    20_000
  );

  it(
    'unlocks properly with correct PIN and rejects wrong PIN',
    async () => {
      const pin = '7777';
      await vaultService.init(pin, dummyKeyring);
      vaultService.lock();

      const failed = await vaultService.unlock('0000');
      expect(failed).toBe(false);
      expect(vaultService.isLocked()).toBe(true);

      const success = await vaultService.unlock('7777');
      expect(success).toBe(true);
      expect(vaultService.isLocked()).toBe(false);
    },
    20_000
  );

  it(
    'unlocks with double-encrypted biometric secret',
    async () => {
      const pin = '8888';
      await vaultService.init(pin, dummyKeyring);
      vaultService.lock();

      const success = await vaultService.unlockWithBiometric();
      expect(success).toBe(true);
      expect(vaultService.isLocked()).toBe(false);
    },
    20_000
  );

  it(
    'enforces hw1: StrongBox envelope, bio1: kernel biometric gate, and native lockout end-to-end',
    async () => {
      let nativeFailedAttempts = 0;
      let nativeLockoutMs = 0;
      let biometricAuthorized = true;

      setNativeVaultSecurityForTests({
        async derivePbkdf2Sha512Hex(password, saltHex, iterations, keyLengthBytes) {
          if (iterations < 210_000 || keyLengthBytes < 16 || keyLengthBytes > 64) {
            throw new Error('E_PBKDF2_ARGS: Iterations must meet >= 210,000 OWASP PBKDF2-SHA512 standard');
          }

          if (nativeLockoutMs > 0) {
            throw new Error(`LOCKOUT:${String(nativeLockoutMs)}`);
          }

          const clean = saltHex.startsWith('0x') ? saltHex.slice(2) : saltHex;
          const saltBytes = new Uint8Array(clean.length / 2);

          for (let i = 0; i < saltBytes.length; i += 1) {
            saltBytes[i] = parseInt(clean.substring(i * 2, i * 2 + 2), 16);
          }

          const pwdBytes = new TextEncoder().encode(`hw-hmac:${password}`);

          // SAFETY: Optional BoringSSL test hook installed by `scripts/bunTestPreload.mjs`.
          const testPbkdf2 = (globalThis as GlobalWithTestPbkdf2).__otakuTestPbkdf2Sha512;

          if (testPbkdf2) {
            const derived = testPbkdf2(pwdBytes, saltBytes, iterations);

            return Array.from(derived.slice(0, keyLengthBytes), (b) =>
              b.toString(16).padStart(2, '0')
            ).join('');
          }

          const baseKey = await globalThis.crypto.subtle.importKey(
            'raw',
            pwdBytes,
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
            keyLengthBytes * 8
          );

          return Array.from(new Uint8Array(derivedBits), (b) => b.toString(16).padStart(2, '0')).join('');
        },
        async hardwareSeal(plaintext) {
          return `hw1:testiv:${btoa(plaintext)}`;
        },
        async hardwareOpen(sealedPayload) {
          return atob(sealedPayload.split(':')[2] ?? '');
        },
        async biometricSeal(plaintext) {
          return `bio1:wrapped:${btoa(plaintext)}`;
        },
        async biometricOpen(sealedPayload) {
          if (!biometricAuthorized) {
            return null;
          }

          return atob(sealedPayload.split(':')[2] ?? '');
        },
        async clearBiometricKey() {
          return true;
        },
        async getPinLockoutRemainingMs() {
          return nativeLockoutMs;
        },
        async recordPinFailure() {
          nativeFailedAttempts += 1;
          nativeLockoutMs = nativeFailedAttempts >= 5 ? 30_000 : 0;

          return { failedAttempts: nativeFailedAttempts, lockoutMs: nativeLockoutMs };
        },
        async resetPinFailures() {
          nativeFailedAttempts = 0;
          nativeLockoutMs = 0;

          return true;
        },
        async setWindowSecure() {
          return true;
        },
      });

      await vaultService.init('2468', dummyKeyring, { enableBiometric: true });
      expect((secureStoreMock.get('otaku.vault.payload') ?? '').startsWith('hw1:')).toBe(true);
      expect((secureStoreMock.get('otaku.vault.biometric.cipher.v2') ?? '').startsWith('bio1:')).toBe(
        true
      );

      vaultService.lock();

      // Rejects biometric unlock if kernel CryptoObject auth fails/cancels
      biometricAuthorized = false;
      expect(await vaultService.unlockWithBiometric('Unlock Otaku', 'Use PIN')).toBe(false);
      expect(vaultService.isLocked()).toBe(true);

      // Unlocks cleanly when kernel CryptoObject authorizes
      biometricAuthorized = true;
      expect(await vaultService.unlockWithBiometric('Unlock Otaku', 'Use PIN')).toBe(true);
      expect(vaultService.isLocked()).toBe(false);

      // Enforces native lockout after 5 wrong PIN attempts
      vaultService.lock();

      for (let i = 1; i <= 4; i += 1) {
        expect(await vaultService.unlock('0000')).toBe(false);
      }

      await expect(vaultService.unlock('0000')).rejects.toThrow(VaultLockoutError);
      await expect(vaultService.unlock('2468')).rejects.toThrow(VaultLockoutError);

      await PinRateLimiter.reset();
      expect(await vaultService.unlock('2468')).toBe(true);

      // Refuses unsealed downgrade payloads on hardware-backed devices
      vaultService.lock();
      secureStoreMock.set('otaku.vault.payload', '{"unsealed":true}');
      await expect(vaultService.hasVault()).rejects.toThrow(
        'Refusing unsealed vault payload on hardware-backed device'
      );
    },
    30_000
  );

  it(
    'enforces persistent exponential PIN lockout after 5 failed attempts',
    async () => {
      const pin = '3141';
      await vaultService.init(pin, dummyKeyring);
      vaultService.lock();

      for (let attempt = 1; attempt <= 4; attempt += 1) {
        expect(await vaultService.unlock('0000')).toBe(false);
      }

      await expect(vaultService.unlock('0000')).rejects.toThrow(VaultLockoutError);
      await expect(vaultService.unlock(pin)).rejects.toThrow(VaultLockoutError);

      await PinRateLimiter.reset();
      expect(await vaultService.unlock(pin)).toBe(true);
    },
    30_000
  );

  it(
    'changes passcode and re-encrypts vault',
    async () => {
      const oldPin = '1111';
      const newPin = '2222';
      await vaultService.init(oldPin, dummyKeyring);
      vaultService.lock();

      const changed = await vaultService.changePin(oldPin, newPin);
      expect(changed).toBe(true);

      vaultService.lock();
      expect(await vaultService.unlock(oldPin)).toBe(false);
      expect(await vaultService.unlock(newPin)).toBe(true);
    },
    30_000
  );

  it(
    'resets and wipes vault from storage and memory',
    async () => {
      const pin = '9999';
      await vaultService.init(pin, dummyKeyring);

      await vaultService.reset();
      expect(vaultService.isLocked()).toBe(true);
      expect(await vaultService.hasVault()).toBe(false);
      expect(await vaultService.getMnemonic()).toBe(null);
    },
    20_000
  );

  it(
    'recovers encrypted vault from atomic backup slot if primary slot is lost',
    async () => {
      const pin = '5454';
      await vaultService.init(pin, dummyKeyring);
      vaultService.lock();

      secureStoreMock.delete('otaku.vault.payload');

      expect(await vaultService.hasVault()).toBe(true);
      expect(await vaultService.unlock(pin)).toBe(true);
      expect(await vaultService.getMnemonic()).toBe(dummyKeyring.data.mnemonic);
    },
    20_000
  );

  it(
    'completes vault signup cleanly and downgrades to PIN-only when Android biometricSeal lacks AUTH_BIOMETRIC_STRONG',
    async () => {
      setNativeVaultSecurityForTests({
        async derivePbkdf2Sha512Hex(password, saltHex, iterations, keyLengthBytes) {
          if (iterations < 210_000) {
            throw new Error('E_PBKDF2_ARGS');
          }

          const clean = saltHex.startsWith('0x') ? saltHex.slice(2) : saltHex;
          const saltBytes = new Uint8Array(clean.length / 2);

          for (let i = 0; i < saltBytes.length; i += 1) {
            saltBytes[i] = parseInt(clean.substring(i * 2, i * 2 + 2), 16);
          }

          const pwdBytes = new TextEncoder().encode(`hw-hmac:${password}`);

          const baseKey = await globalThis.crypto.subtle.importKey(
            'raw',
            pwdBytes,
            'PBKDF2',
            false,
            ['deriveBits']
          );

          const derivedBits = await globalThis.crypto.subtle.deriveBits(
            { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-512' },
            baseKey,
            keyLengthBytes * 8
          );

          return Array.from(new Uint8Array(derivedBits), (b) => b.toString(16).padStart(2, '0')).join('');
        },
        async hardwareSeal(plaintext) {
          return `hw1:testiv:${btoa(plaintext)}`;
        },
        async hardwareOpen(sealedPayload) {
          return atob(sealedPayload.split(':')[2] ?? '');
        },
        async biometricSeal() {
          throw new Error(
            'InvalidAlgorithmParameterException: At least one biometric must be enrolled'
          );
        },
        async biometricOpen() {
          return null;
        },
        async clearBiometricKey() {
          return true;
        },
        async getPinLockoutRemainingMs() {
          return 0;
        },
        async recordPinFailure() {
          return { failedAttempts: 1, lockoutMs: 0 };
        },
        async resetPinFailures() {
          return true;
        },
        async setWindowSecure() {
          return true;
        },
      });

      const address = await vaultService.init('5678', dummyKeyring, { enableBiometric: true });
      expect(address).toBe('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk');
      expect(vaultService.isLocked()).toBe(false);
      expect(nonSecretStoreMock.get('lock.method')).toBe('passcode');

      vaultService.lock();
      expect(await vaultService.unlock('5678')).toBe(true);
    },
    20_000
  );
});
