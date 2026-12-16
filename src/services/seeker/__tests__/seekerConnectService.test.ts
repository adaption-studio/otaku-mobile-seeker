import { ed25519 } from '@noble/curves/ed25519.js';
import {
  SeekerConnectError,
  SeekerConnectErrorCode,
  type DappIdentity,
  type SeekerSignInPayload,
} from '@solana-mobile/seeker-connect-core';
import {
  address,
  getCompiledTransactionMessageEncoder,
  getTransactionDecoder,
  getTransactionEncoder,
  type Address,
  type Blockhash,
  type SignatureBytes,
} from '@solana/kit';
import bs58 from 'bs58';
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import {
  OTAKU_SEEKER_IDENTITY,
  isSeekerPlatformConstants,
  seekerConnectService,
  setSeekerConnectSdkForTests,
  type SeekerConnectSdk,
} from '@/services/seeker';
import { base64ToBytes, bytesToBase64 } from '@/services/solana/codec';
import { signSerializedTransaction } from '@/services/solana/transaction';
import { SYSTEM_PROGRAM_ID } from '@/services/tx-firewall/instructionFirewall';
import { signMessage } from '@/services/wallet/signingService';
import {
  setWalletAccountStorageForTests,
  walletAccountService,
} from '@/services/wallet/walletAccountService';

function createMemoryKeypair() {
  const secretKey = new Uint8Array(32).fill(7);
  const publicKey = ed25519.getPublicKey(secretKey);

  return {
    secretKey,
    publicKey,
    address: bs58.encode(publicKey),
  };
}

function buildUnsignedTxBase64(payerAddress: string): string {
  const recipient = '11111111111111111111111111111113';
  const data = new Uint8Array(12);
  data[0] = 2;

  // SAFETY: Valid Base58 dummy blockhash test fixture.
  const dummyBlockhash = '11111111111111111111111111111111' as Blockhash;

  const messageBytes = new Uint8Array(
    getCompiledTransactionMessageEncoder().encode({
      version: 'legacy',
      header: {
        numSignerAccounts: 1,
        numReadonlySignerAccounts: 0,
        numReadonlyNonSignerAccounts: 1,
      },
      staticAccounts: [
        address(payerAddress),
        address(recipient),
        address(SYSTEM_PROGRAM_ID),
      ],
      lifetimeToken: dummyBlockhash,
      instructions: [
        {
          programAddressIndex: 2,
          accountIndices: [0, 1],
          data,
        },
      ],
    }),
  );

  const txBytes = new Uint8Array(
    getTransactionEncoder().encode({
      // SAFETY: Encoded compiled message bytes match `@solana/kit` transaction envelope.
      messageBytes: messageBytes as never,
      // SAFETY: Valid Base58 signer key mapped to null signature slot.
      signatures: { [payerAddress as Address]: null as SignatureBytes | null },
    }),
  );

  return bytesToBase64(txBytes);
}

describe('seekerDevice detection', () => {
  it('detects Seeker hardware only on Android with Model === "Seeker"', () => {
    expect(isSeekerPlatformConstants({ Model: 'Seeker', Brand: 'solanamobile' }, 'android')).toBe(
      true,
    );
    expect(isSeekerPlatformConstants({ Model: '  seeker ' }, 'android')).toBe(true);
    expect(isSeekerPlatformConstants({ Model: 'Seeker' }, 'ios')).toBe(false);
    expect(isSeekerPlatformConstants({ Model: 'Pixel 9' }, 'android')).toBe(false);
    expect(isSeekerPlatformConstants(undefined, 'android')).toBe(false);
  });
});

describe('seekerConnectService', () => {
  const store = new Map<string, string>();
  const keypair = createMemoryKeypair();
  let capturedIdentity: DappIdentity | null = null;
  let capturedSignMessagePayload: Uint8Array[] = [];
  let capturedSignInPayload: SeekerSignInPayload | undefined;
  let returnConcatenatedPayload = false;
  let returnInvalidSignature = false;

  const fakeSdk: SeekerConnectSdk = {
    configure: async (config) => {
      capturedIdentity = config.identity;
    },
    walletAvailability: async () => 'certified',
    restore: async () => ({
      accounts: [
        {
          address: keypair.address,
          publicKey: keypair.publicKey,
          label: 'Seeker Seed Vault',
        },
      ],
      authToken: 'auth-token-1',
      chain: 'solana:mainnet',
      capabilities: {
        supportedTransactionVersions: ['legacy', 0],
        features: ['solana:signTransactions'],
        supportsSignAndSendTransactions: true,
      },
    }),
    connect: async () => ({
      accounts: [
        {
          address: keypair.address,
          publicKey: keypair.publicKey,
          label: 'Seeker Seed Vault',
        },
      ],
      authToken: 'auth-token-1',
      chain: 'solana:mainnet',
      capabilities: {
        supportedTransactionVersions: ['legacy', 0],
        features: ['solana:signTransactions'],
        supportsSignAndSendTransactions: true,
      },
    }),
    signIn: async (payload) => {
      capturedSignInPayload = payload;

      const signedText = [
        `${payload?.domain ?? 'api.otakufinance.trade'} wants you to sign in with your Solana account:`,
        keypair.address,
        '',
        payload?.statement ?? 'Sign in to Otaku Wallet.',
        '',
        `URI: ${payload?.uri ?? 'https://api.otakufinance.trade'}`,
        `Version: ${payload?.version ?? '1'}`,
        `Chain ID: solana:${payload?.chainId ?? 'mainnet'}`,
        `Nonce: ${payload?.nonce ?? 'siws_test_nonce_123456'}`,
        `Issued At: ${payload?.issuedAt ?? '2026-12-16T06:00:00.000Z'}`,
        `Expiration Time: ${payload?.expirationTime ?? '2026-12-16T06:05:00.000Z'}`,
      ].join('\n');

      const signedMessage = new TextEncoder().encode(signedText);
      const signature = ed25519.sign(signedMessage, keypair.secretKey);

      if (returnInvalidSignature) {
        signature[0] = (signature[0] ?? 0) ^ 0xff;
      }

      return {
        address: keypair.address,
        publicKey: keypair.publicKey,
        signedMessage,
        signature,
      };
    },
    signMessages: async (_addresses, payloads) => {
      capturedSignMessagePayload = payloads;

      return payloads.map((msg) => {
        const sig = ed25519.sign(msg, keypair.secretKey);

        if (returnInvalidSignature) {
          sig[0] = (sig[0] ?? 0) ^ 0xff;
        }

        if (!returnConcatenatedPayload) {
          return sig;
        }

        const combined = new Uint8Array(msg.length + sig.length);
        combined.set(msg, 0);
        combined.set(sig, msg.length);

        return combined;
      });
    },
    signTransactions: async (payloads) =>
      payloads.map((txBytes) => {
        const decoded = getTransactionDecoder().decode(txBytes);
        const sig = ed25519.sign(Uint8Array.from(decoded.messageBytes), keypair.secretKey);

        // SAFETY: Test fixture populates the signer signature slot with Ed25519 signature bytes.
        const signedTx = {
          ...decoded,
          signatures: {
            ...decoded.signatures,
            [keypair.address as Address]: sig as SignatureBytes,
          } as typeof decoded.signatures,
        };

        return new Uint8Array(getTransactionEncoder().encode(signedTx));
      }),
    disconnect: async () => {},
  };

  beforeEach(() => {
    store.clear();
    capturedIdentity = null;
    capturedSignMessagePayload = [];
    capturedSignInPayload = undefined;
    returnConcatenatedPayload = false;
    returnInvalidSignature = false;

    setWalletAccountStorageForTests({
      getString: (key) => store.get(key),
      setString: (key, val) => {
        store.set(key, val);
      },
      remove: (key) => {
        store.delete(key);
      },
      subscribe: () => () => {},
    });

    setSeekerConnectSdkForTests(fakeSdk, { isAndroid: true });
  });

  afterEach(() => {
    setSeekerConnectSdkForTests(null);
    setWalletAccountStorageForTests(null);
  });

  it('configures HTTPS identity, connects certified Seeker wallet, and activates signer mode', async () => {
    const available = await seekerConnectService.checkCertifiedWalletAvailable();
    expect(available).toBe(true);
    expect(capturedIdentity).toEqual(OTAKU_SEEKER_IDENTITY);

    const account = await seekerConnectService.connectAndActivateAccount();
    expect(account.address).toBe(keypair.address);
    expect(walletAccountService.isSeekerConnectMode()).toBe(true);
    expect(walletAccountService.getActiveAddress()).toBe(keypair.address);
    expect(walletAccountService.getAccounts()[0]?.type).toBe('seeker');
  });

  it('rejects connect when wallet returns no accounts and classifies dismissal errors', async () => {
    setSeekerConnectSdkForTests(
      {
        ...fakeSdk,
        connect: async () => ({
          accounts: [],
          authToken: 'empty',
          chain: 'solana:mainnet',
          capabilities: {
            supportedTransactionVersions: ['legacy', 0],
            features: [],
            supportsSignAndSendTransactions: false,
          },
        }),
      },
      { isAndroid: true },
    );

    await expect(seekerConnectService.connectAndActivateAccount()).rejects.toThrow(
      'Seeker Connect did not return an authorized Solana account.',
    );

    expect(
      seekerConnectService.isUserDismissedSeekerError(
        new SeekerConnectError(SeekerConnectErrorCode.cancelled, 'cancelled'),
      ),
    ).toBe(true);
    expect(
      seekerConnectService.isUserDismissedSeekerError(
        new SeekerConnectError(SeekerConnectErrorCode.authorizationDeclined, 'declined'),
      ),
    ).toBe(true);
    expect(
      seekerConnectService.isUserDismissedSeekerError(
        new SeekerConnectError(SeekerConnectErrorCode.associationFailed, 'timeout'),
      ),
    ).toBe(false);
  });

  it('verifies detached and concatenated MWA message signatures and rejects invalid signatures', async () => {
    await seekerConnectService.connectAndActivateAccount();

    const msg = new TextEncoder().encode('Otaku SIWS challenge nonce-123');
    const signedDetached = await signMessage(msg);

    expect(signedDetached.publicKey).toBe(keypair.address);
    expect(ed25519.verify(signedDetached.signature, msg, keypair.publicKey)).toBe(true);
    expect(capturedSignMessagePayload[0]).toEqual(msg);

    returnConcatenatedPayload = true;
    const signedConcat = await signMessage(msg);
    expect(ed25519.verify(signedConcat.signature, msg, keypair.publicKey)).toBe(true);

    returnInvalidSignature = true;

    await expect(signMessage(msg)).rejects.toThrow(
      'Seeker Connect returned an invalid Ed25519 signature.',
    );
  });

  it('routes signSerializedTransaction to Seeker Connect and rejects non-required signers', async () => {
    await seekerConnectService.connectAndActivateAccount();

    const txBase64 = buildUnsignedTxBase64(keypair.address);
    const signed = await signSerializedTransaction(txBase64, keypair.address);

    expect(signed.signerAddress).toBe(keypair.address);
    expect(bs58.decode(signed.signature)).toHaveLength(64);

    const decodedSigned = getTransactionDecoder().decode(base64ToBytes(signed.signedTransactionBase64));
    expect(Object.keys(decodedSigned.signatures)).toContain(keypair.address);

    const otherAddress = bs58.encode(new Uint8Array(32).fill(9));

    await expect(signSerializedTransaction(txBase64, otherAddress)).rejects.toThrow(
      'This wallet is not a required signer for the transaction.',
    );
  });

  it('completes 1-tap SIWS signIn compatible with backend format and rejects forged SIWS signatures', async () => {
    const serverPayload: SeekerSignInPayload = {
      domain: 'api.otakufinance.trade',
      statement: 'Sign in to Otaku Wallet.',
      uri: 'https://api.otakufinance.trade',
      version: '1',
      chainId: 'mainnet',
      nonce: '0123456789abcdef0123456789abcdef',
      issuedAt: '2026-12-16T06:00:00.000Z',
      expirationTime: '2026-12-16T06:05:00.000Z',
    };

    const proof = await seekerConnectService.signInAndActivateAccount(serverPayload);

    expect(capturedSignInPayload).toEqual(serverPayload);
    expect(proof.address).toBe(keypair.address);
    expect(walletAccountService.isSeekerConnectMode()).toBe(true);
    expect(walletAccountService.getActiveAddress()).toBe(keypair.address);

    const decodedText = new TextDecoder().decode(base64ToBytes(proof.signedMessageBase64));

    expect(decodedText).toContain('api.otakufinance.trade wants you to sign in with your Solana account:');
    expect(decodedText).toContain(`Nonce: ${serverPayload.nonce}`);
    expect(decodedText).toContain(`URI: ${serverPayload.uri}`);
    expect(
      ed25519.verify(
        bs58.decode(proof.signatureBase58),
        base64ToBytes(proof.signedMessageBase64),
        keypair.publicKey,
      ),
    ).toBe(true);

    returnInvalidSignature = true;

    await expect(seekerConnectService.signInAndActivateAccount(serverPayload)).rejects.toThrow(
      'Seeker Connect returned an invalid SIWS Ed25519 signature.',
    );
  });
});
