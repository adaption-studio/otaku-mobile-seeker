import { beforeAll, beforeEach, describe, expect, it, mock } from 'bun:test';

import { ed25519 } from '@noble/curves/ed25519.js';
import bs58 from 'bs58';

const secureStore = new Map<string, string>();

mock.module('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secureStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secureStore.delete(key);
  },
}));

const nonSecretStore = new Map<string, string>();

mock.module('@/services/storage/nonSecretStorage', () => ({
  nonSecretStorage: {
    getString: (key: string) => nonSecretStore.get(key),
    setString: (key: string, value: string) => {
      nonSecretStore.set(key, value);
    },
    remove: (key: string) => {
      nonSecretStore.delete(key);
    },
  },
  subscribeToStorage: () => () => {},
}));

const TEST_MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

describe('signingService', () => {
  let signMessage: typeof import('@/services/wallet/signingService').signMessage;
  let signAuthChallenge: typeof import('@/services/wallet/signingService').signAuthChallenge;
  let getPrimaryPublicKey: typeof import('@/services/wallet/signingService').getPrimaryPublicKey;
  let vaultService: typeof import('@/services/vault/vaultService').vaultService;

  beforeAll(async () => {
    secureStore.clear();
    nonSecretStore.clear();

    const vaultModule = await import('@/services/vault/vaultService');
    vaultService = vaultModule.vaultService;
    vaultService.lock();

    await vaultService.init('1234', {
      type: 'HD Key Tree',
      data: { mnemonic: TEST_MNEMONIC, numberOfAccounts: 1, hdPath: "m/44'/501'/0'/0'" },
    });

    const signingModule = await import('@/services/wallet/signingService');
    signMessage = signingModule.signMessage;
    signAuthChallenge = signingModule.signAuthChallenge;
    getPrimaryPublicKey = signingModule.getPrimaryPublicKey;
  });

  beforeEach(async () => {
    if (vaultService.isLocked()) {
      await vaultService.unlock('1234');
    }
  });

  it('produces a 64-byte Ed25519 signature that verifies against its public key', async () => {
    const message = new TextEncoder().encode('Sign this message to authenticate with Otaku.');

    const signed = await signMessage(message);

    expect(signed.signature).toHaveLength(64);
    expect(ed25519.verify(signed.signature, message, bs58.decode(signed.publicKey))).toBe(true);
  });

  it('does not verify a tampered message', async () => {
    const signed = await signMessage(new TextEncoder().encode('original'));

    expect(ed25519.verify(signed.signature, new TextEncoder().encode('tampered'), bs58.decode(signed.publicKey))).toBe(
      false,
    );
  });

  it('exposes the primary public key while the vault is unlocked', async () => {
    const publicKey = await getPrimaryPublicKey();

    expect(publicKey).not.toBeNull();
    expect(bs58.decode(publicKey ?? '').length).toBe(32);
  });

  it('signs the auth challenge as a Base58 signature', async () => {
    const signature = await signAuthChallenge('challenge message');

    expect(bs58.decode(signature)).toHaveLength(64);
  });

  it('refuses to sign an empty message', async () => {
    await expect(signMessage(new Uint8Array())).rejects.toMatchObject({ code: 'empty_message' });
  });

  it('refuses to sign while the vault is locked', async () => {
    vaultService.lock();

    await expect(signMessage(new TextEncoder().encode('hello'))).rejects.toMatchObject({ code: 'locked' });
  });
});
