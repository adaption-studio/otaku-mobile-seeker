import { beforeAll, describe, expect, it, mock } from 'bun:test';

import { ed25519 } from '@noble/curves/ed25519.js';
import {
  address,
  blockhash,
  compileTransaction,
  createTransactionMessage,
  getTransactionDecoder,
  getTransactionEncoder,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from '@solana/kit';
import bs58 from 'bs58';

import { base64ToBytes, bytesToBase58, bytesToBase64, bytesToHex, hexToBytes } from '@/services/solana/codec';
import { deriveSolanaAddressFromMnemonic } from '@/services/wallet/solanaKeyDerivation';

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

async function buildSerializedTransaction(feePayer: string): Promise<string> {
  const message = setTransactionMessageLifetimeUsingBlockhash(
    { blockhash: blockhash('11111111111111111111111111111111'), lastValidBlockHeight: 1000n },
    setTransactionMessageFeePayer(address(feePayer), createTransactionMessage({ version: 0 })),
  );

  const transaction = compileTransaction(message);

  return bytesToBase64(new Uint8Array(getTransactionEncoder().encode(transaction)));
}

describe('solana codec', () => {
  it('round-trips base64, hex, and base58', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255, 42]);

    expect(hexToBytes(bytesToHex(bytes))).toEqual(bytes);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
    expect(bs58.decode(bytesToBase58(bytes))).toEqual(bytes);
  });
});

describe('transaction signing', () => {
  let signSerializedTransaction: typeof import('@/services/solana/transaction').signSerializedTransaction;
  let getRequiredSignerAddresses: typeof import('@/services/solana/transaction').getRequiredSignerAddresses;
  let walletAddress: string;

  beforeAll(async () => {
    secureStore.clear();
    nonSecretStore.clear();

    const vaultModule = await import('@/services/vault/vaultService');
    vaultModule.vaultService.lock();
    await vaultModule.vaultService.init('1234', {
      type: 'HD Key Tree',
      data: { mnemonic: TEST_MNEMONIC, numberOfAccounts: 1, hdPath: "m/44'/501'/0'/0'" },
    });

    const transactionModule = await import('@/services/solana/transaction');
    signSerializedTransaction = transactionModule.signSerializedTransaction;
    getRequiredSignerAddresses = transactionModule.getRequiredSignerAddresses;

    walletAddress = deriveSolanaAddressFromMnemonic(TEST_MNEMONIC);
  });

  it('exposes the wallet as the required signer', async () => {
    const serialized = await buildSerializedTransaction(walletAddress);

    expect(getRequiredSignerAddresses(serialized)).toContain(walletAddress);
  });

  it('signs the transaction message bytes with a verifiable Ed25519 signature', async () => {
    const serialized = await buildSerializedTransaction(walletAddress);

    const result = await signSerializedTransaction(serialized, walletAddress);
    const decoded = getTransactionDecoder().decode(base64ToBytes(result.signedTransactionBase64));
    const entry = Object.entries(decoded.signatures).find(([key]) => key === walletAddress);

    expect(entry).toBeDefined();

    const signature = entry?.[1];

    expect(signature).not.toBeNull();
    expect(signature?.length).toBe(64);
    expect(result.signature).toBe(bytesToBase58(new Uint8Array(signature ?? new Uint8Array())));

    // The signature is over the compiled message bytes, verified by the wallet public key.
    const valid = ed25519.verify(
      new Uint8Array(signature ?? new Uint8Array()),
      new Uint8Array(decoded.messageBytes),
      bs58.decode(walletAddress),
    );

    expect(valid).toBe(true);
  });

  it('refuses to sign when the wallet is not a required signer', async () => {
    const serialized = await buildSerializedTransaction(walletAddress);

    await expect(signSerializedTransaction(serialized, '11111111111111111111111111111111')).rejects.toMatchObject({
      code: 'not_a_signer',
    });
  });
});
