import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { setNativeVaultSecurityForTests } from '@/services/security/nativeVaultSecurity';

import {
  dappPermissionsService,
  parseTrustedDappOrigin,
  setDappPermissionsBackendForTests,
} from '../index';

const ACCOUNT_A = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';

const ACCOUNT_B = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';

describe('dappPermissionsService (StrongBox-sealed Web3 Origin Permission Controller)', () => {
  const storageMap = new Map<string, string>();
  let openCalls = 0;

  beforeEach(() => {
    storageMap.clear();
    openCalls = 0;

    setNativeVaultSecurityForTests({
      derivePbkdf2Sha512Hex: async () => '00'.repeat(32),
      hardwareSeal: async (pt) => `hw1:iv:${Buffer.from(pt, 'utf8').toString('base64')}`,
      hardwareOpen: async (sealed) => {
        openCalls += 1;
        const body = sealed.split(':')[2] ?? '';

        return Buffer.from(body, 'base64').toString('utf8');
      },
      biometricSeal: async (pt) => `bio1:iv:${pt}`,
      biometricOpen: async () => null,
      clearBiometricKey: async () => true,
      getPinLockoutRemainingMs: async () => 0,
      recordPinFailure: async () => ({ failedAttempts: 0, lockoutMs: 0 }),
      resetPinFailures: async () => true,
      setWindowSecure: async () => true,
    });

    setDappPermissionsBackendForTests({
      getString: (k) => storageMap.get(k),
      set: (k, v) => {
        storageMap.set(k, v);
      },
      remove: (k) => {
        storageMap.delete(k);
      },
    });
    dappPermissionsService.clearAll();
  });

  afterEach(() => {
    dappPermissionsService.clearAll();
    setDappPermissionsBackendForTests(null);
    setNativeVaultSecurityForTests(null);
  });

  it('accepts only HTTPS and loopback dev origins, rejecting insecure HTTP, file:, data:, and javascript: origins', () => {
    expect(parseTrustedDappOrigin('https://JUP.AG/swap/SOL-USDC')).toEqual({
      origin: 'https://jup.ag',
      hostname: 'jup.ag',
    });
    expect(parseTrustedDappOrigin('http://localhost:3000/app')).toEqual({
      origin: 'http://localhost:3000',
      hostname: 'localhost',
    });
    expect(parseTrustedDappOrigin('http://jup.ag/swap')).toBeNull();
    expect(parseTrustedDappOrigin('javascript:alert(1)')).toBeNull();
    expect(parseTrustedDappOrigin('file:///sdcard/evil.html')).toBeNull();
    expect(parseTrustedDappOrigin('data:text/html,<h1>hi</h1>')).toBeNull();
  });

  it('scopes grants strictly per (origin, accountAddress), seals with hw1:, rejects tampered storage, and expires TTLs', async () => {
    const t0 = 1_700_000_000_000;

    await expect(
      dappPermissionsService.grantPermission('http://evil-http.xyz', ACCOUNT_A, undefined, t0)
    ).rejects.toThrow('insecure or malformed origin');

    await dappPermissionsService.grantPermission(
      'https://app.privy.io/login',
      ACCOUNT_A,
      undefined,
      t0
    );

    const rawStored = storageMap.get('dapp.sealed_permissions.v1');
    expect(rawStored?.startsWith('hw1:')).toBe(true);
    expect(rawStored?.includes('privy.io')).toBe(false);

    // Account A is permitted on https://app.privy.io, but Account B and sibling subdomains are NOT!
    expect(await dappPermissionsService.hasPermission('https://app.privy.io', ACCOUNT_A, t0)).toBe(
      true
    );
    expect(await dappPermissionsService.hasPermission('https://app.privy.io', ACCOUNT_B, t0)).toBe(
      false
    );
    expect(
      await dappPermissionsService.hasPermission('https://evil.privy.io', ACCOUNT_A, t0)
    ).toBe(false);
    expect(openCalls).toBe(0);

    // Expired after 30 days + 1ms
    const afterExpiry = t0 + 30 * 24 * 60 * 60 * 1_000 + 1;
    expect(
      await dappPermissionsService.hasPermission('https://app.privy.io', ACCOUNT_A, afterExpiry)
    ).toBe(false);

    // Wipe RAM cache (simulating vaultService.lock()) -> reopens via StrongBox
    dappPermissionsService.wipeMemoryCache();
    expect(
      await dappPermissionsService.hasPermission('https://app.privy.io', ACCOUNT_A, t0 + 1_000)
    ).toBe(true);
    expect(openCalls).toBe(1);

    // Explicit revocation removes origin grant immediately
    const revoked = await dappPermissionsService.revokePermission('https://app.privy.io/dashboard');
    expect(revoked).toBe(true);
    expect(
      await dappPermissionsService.hasPermission('https://app.privy.io', ACCOUNT_A, t0 + 1_000)
    ).toBe(false);

    // Unsealed disk tampering fails closed when native hardware security is active
    dappPermissionsService.wipeMemoryCache();
    storageMap.set('dapp.sealed_permissions.v1', '{"https://attacker.xyz":{}}');
    await expect(
      dappPermissionsService.hasPermission('https://attacker.xyz', ACCOUNT_A, t0)
    ).rejects.toThrow('Refusing unsealed dApp permission payload');
  });
});
