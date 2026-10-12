import { beforeEach, describe, expect, it, mock } from 'bun:test';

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

  beforeEach(async () => {
    secureStoreMock.clear();
    const mod = await import('../vaultService');
    vaultService = mod.vaultService;
    vaultService.lock();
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

  it('initializes and unlocks the vault with the user PIN and registers active Solana address', async () => {
    const pin = '1234';
    await vaultService.init(pin, dummyKeyring);

    expect(vaultService.isLocked()).toBe(false);
    expect(await vaultService.hasVault()).toBe(true);

    const mnemonic = await vaultService.getMnemonic();
    expect(mnemonic).toBe(
      'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
    );

    const { walletAccountService } = await import('@/services/wallet/walletAccountService');
    expect(walletAccountService.getActiveAddress()).toBe('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk');
    expect(walletAccountService.getAccounts()).toHaveLength(1);
    expect(walletAccountService.getAccounts()[0].address).toBe('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk');
  });

  it('wipes decrypted keys from memory on lock', async () => {
    const pin = '4321';
    await vaultService.init(pin, dummyKeyring);

    expect(vaultService.isLocked()).toBe(false);
    vaultService.lock();

    expect(vaultService.isLocked()).toBe(true);
    expect(await vaultService.getMnemonic()).toBe(null);
  });

  it('unlocks properly with correct PIN and rejects wrong PIN', async () => {
    const pin = '7777';
    await vaultService.init(pin, dummyKeyring);
    vaultService.lock();

    const failed = await vaultService.unlock('0000');
    expect(failed).toBe(false);
    expect(vaultService.isLocked()).toBe(true);

    const success = await vaultService.unlock('7777');
    expect(success).toBe(true);
    expect(vaultService.isLocked()).toBe(false);
  });

  it('unlocks with biometric secret', async () => {
    const pin = '8888';
    await vaultService.init(pin, dummyKeyring);
    vaultService.lock();

    const success = await vaultService.unlockWithBiometric();
    expect(success).toBe(true);
    expect(vaultService.isLocked()).toBe(false);
  });

  it('changes passcode and re-encrypts vault', async () => {
    const oldPin = '1111';
    const newPin = '2222';
    await vaultService.init(oldPin, dummyKeyring);
    vaultService.lock();

    const changed = await vaultService.changePin(oldPin, newPin);
    expect(changed).toBe(true);

    vaultService.lock();
    expect(await vaultService.unlock(oldPin)).toBe(false);
    expect(await vaultService.unlock(newPin)).toBe(true);
  });

  it('resets and wipes vault from storage and memory', async () => {
    const pin = '9999';
    await vaultService.init(pin, dummyKeyring);

    await vaultService.reset();
    expect(vaultService.isLocked()).toBe(true);
    expect(await vaultService.hasVault()).toBe(false);
    expect(await vaultService.getMnemonic()).toBe(null);
  });
});
