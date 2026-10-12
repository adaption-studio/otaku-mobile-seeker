import { beforeEach, describe, expect, it, mock } from 'bun:test';

const memoryStore = new Map<string, string>();

mock.module('@/services/storage/nonSecretStorage', () => ({
  nonSecretStorage: {
    getString: (key: string) => memoryStore.get(key),
    setString: (key: string, val: string) => {
      memoryStore.set(key, val);
    },
    remove: (key: string) => {
      memoryStore.delete(key);
    },
  },
  subscribeToStorage: () => () => {},
}));

describe('WalletAccountService', () => {
  let walletAccountService: typeof import('../walletAccountService').walletAccountService;

  beforeEach(async () => {
    memoryStore.clear();
    const mod = await import('../walletAccountService');
    walletAccountService = mod.walletAccountService;
    walletAccountService.clear();
  });

  it('manages active address in non-secret storage', () => {
    expect(walletAccountService.getActiveAddress()).toBe(null);

    const address = 'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk';
    walletAccountService.setActiveAddress(address);

    expect(walletAccountService.getActiveAddress()).toBe(address);
  });

  it('adds new accounts and auto-selects first account as active', () => {
    expect(walletAccountService.getAccounts()).toEqual([]);

    const address1 = 'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk';
    walletAccountService.addAccount({
      address: address1,
      name: 'Account 1',
      type: 'hd',
      createdAt: Date.now(),
    });

    expect(walletAccountService.getAccounts()).toHaveLength(1);
    expect(walletAccountService.getActiveAddress()).toBe(address1);

    const address2 = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
    walletAccountService.addAccount({
      address: address2,
      name: 'Account 2',
      type: 'imported',
      createdAt: Date.now(),
    });

    expect(walletAccountService.getAccounts()).toHaveLength(2);
    // Active address should remain address1
    expect(walletAccountService.getActiveAddress()).toBe(address1);
  });

  it('does not duplicate existing accounts on re-add', () => {
    const address = 'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk';
    walletAccountService.addAccount({
      address,
      name: 'Account 1',
      type: 'hd',
      createdAt: 1000,
    });

    walletAccountService.addAccount({
      address,
      name: 'Duplicate',
      type: 'hd',
      createdAt: 2000,
    });

    expect(walletAccountService.getAccounts()).toHaveLength(1);
    expect(walletAccountService.getAccounts()[0].name).toBe('Account 1');
  });

  it('returns required active address or throws when uninitialized', () => {
    expect(() => walletAccountService.getRequiredActiveAddress()).toThrow(
      'Active Solana wallet address is missing'
    );

    const address = 'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk';
    walletAccountService.setActiveAddress(address);
    expect(walletAccountService.getRequiredActiveAddress()).toBe(address);
  });

  it('throws descriptive error on corrupted accounts storage rather than failing silently', () => {
    // 1. Invalid JSON string
    memoryStore.set('wallet.accounts', 'corrupted-not-json');
    expect(() => walletAccountService.getAccounts()).toThrow(
      'Failed to load accounts'
    );

    // 2. Non-array JSON
    memoryStore.set('wallet.accounts', JSON.stringify({ not: 'an-array' }));
    expect(() => walletAccountService.getAccounts()).toThrow(
      'Stored accounts payload is corrupted'
    );
  });

  it('clears active address and accounts', () => {
    walletAccountService.setActiveAddress('addr1');
    walletAccountService.addAccount({
      address: 'addr1',
      name: 'Account 1',
      type: 'hd',
      createdAt: 1000,
    });

    walletAccountService.clear();

    expect(walletAccountService.getActiveAddress()).toBe(null);
    expect(walletAccountService.getAccounts()).toEqual([]);
  });
});
