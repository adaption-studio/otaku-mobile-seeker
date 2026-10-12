import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { ed25519 } from '@noble/curves/ed25519.js';
import { getTransactionDecoder } from '@solana/kit';
import bs58 from 'bs58';

import { base64ToBytes } from '@/services/solana/codec';
import { getRequiredSignerAddresses, signSerializedTransaction } from '@/services/solana/transaction';
import {
  buildSolTransferTransaction,
  buildSplTransferTransaction,
  deriveAssociatedTokenAddress,
  TOKEN_2022_PROGRAM_ADDRESS,
} from '@/services/solana/transfer';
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

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const LIFETIME = { blockhash: 'So11111111111111111111111111111111111111112', lastValidBlockHeight: 1000 };

function verifySigned(txBase64: string, signerAddress: string): boolean {
  const decoded = getTransactionDecoder().decode(base64ToBytes(txBase64));
  const entry = Object.entries(decoded.signatures).find(([key]) => key === signerAddress);
  const signature = entry?.[1];

  if (signature === null || signature === undefined) {
    return false;
  }

  return ed25519.verify(new Uint8Array(signature), new Uint8Array(decoded.messageBytes), bs58.decode(signerAddress));
}

describe('transfer builder', () => {
  let walletAddress: string;

  beforeEach(async () => {
    secureStore.clear();
    nonSecretStore.clear();

    const vaultModule = await import('@/services/vault/vaultService');
    vaultModule.vaultService.lock();
    await vaultModule.vaultService.init('1234', {
      type: 'HD Key Tree',
      data: { mnemonic: TEST_MNEMONIC, numberOfAccounts: 1, hdPath: "m/44'/501'/0'/0'" },
    });

    walletAddress = deriveSolanaAddressFromMnemonic(TEST_MNEMONIC);
  });

  it('builds a SOL transfer that the wallet signs over the message bytes', async () => {
    const tx = buildSolTransferTransaction({
      from: walletAddress,
      to: 'So11111111111111111111111111111111111111112',
      lamports: 1_000_000n,
      lifetime: LIFETIME,
    });

    expect(getRequiredSignerAddresses(tx)).toContain(walletAddress);

    const signed = await signSerializedTransaction(tx, walletAddress);

    expect(verifySigned(signed.signedTransactionBase64, walletAddress)).toBe(true);
  });

  it('builds an SPL transfer with an idempotent destination ATA', async () => {
    const sourceAta = await deriveAssociatedTokenAddress(walletAddress, USDC_MINT);
    const destinationAta = await deriveAssociatedTokenAddress('So11111111111111111111111111111111111111112', USDC_MINT);

    const tx = buildSplTransferTransaction({
      from: walletAddress,
      to: 'So11111111111111111111111111111111111111112',
      mint: USDC_MINT,
      amountRaw: 1_000_000n,
      lifetime: LIFETIME,
      createDestinationAta: true,
      sourceAta,
      destinationAta,
    });

    expect(getRequiredSignerAddresses(tx)).toContain(walletAddress);

    const signed = await signSerializedTransaction(tx, walletAddress);

    expect(verifySigned(signed.signedTransactionBase64, walletAddress)).toBe(true);
  });

  it('derives distinct associated token accounts per owner', async () => {
    const a = await deriveAssociatedTokenAddress(walletAddress, USDC_MINT);
    const b = await deriveAssociatedTokenAddress('So11111111111111111111111111111111111111112', USDC_MINT);

    expect(a).not.toBe(b);
    expect(bs58.decode(a)).toHaveLength(32);
  });

  it('includes a priority fee and still signs verifiably', async () => {
    const tx = buildSolTransferTransaction({
      from: walletAddress,
      to: 'So11111111111111111111111111111111111111112',
      lamports: 1_000_000n,
      lifetime: LIFETIME,
      priorityFee: { computeUnitLimit: 200_000, priorityFeeMicroLamports: 1_000 },
    });

    const signed = await signSerializedTransaction(tx, walletAddress);

    expect(verifySigned(signed.signedTransactionBase64, walletAddress)).toBe(true);
  });

  it('supports Token-2022 mints', async () => {
    const sourceAta = await deriveAssociatedTokenAddress(walletAddress, USDC_MINT, TOKEN_2022_PROGRAM_ADDRESS);

    const destinationAta = await deriveAssociatedTokenAddress(
      'So11111111111111111111111111111111111111112',
      USDC_MINT,
      TOKEN_2022_PROGRAM_ADDRESS,
    );

    const tx = buildSplTransferTransaction({
      from: walletAddress,
      to: 'So11111111111111111111111111111111111111112',
      mint: USDC_MINT,
      amountRaw: 1_000_000n,
      lifetime: LIFETIME,
      createDestinationAta: false,
      sourceAta,
      destinationAta,
      tokenProgram: TOKEN_2022_PROGRAM_ADDRESS,
    });

    const signed = await signSerializedTransaction(tx, walletAddress);

    expect(verifySigned(signed.signedTransactionBase64, walletAddress)).toBe(true);
  });
});
