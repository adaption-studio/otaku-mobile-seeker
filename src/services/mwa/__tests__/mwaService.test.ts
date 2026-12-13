import { EventEmitter } from 'events';

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { ed25519 } from '@noble/curves/ed25519.js';
import {
  getCompiledTransactionMessageEncoder,
  type Address,
  type Blockhash,
} from '@solana/kit';
import type { SolanaSignInInput, SolanaSignInOutput } from '@solana/wallet-standard-features';
import { createSignInMessageText, verifySignIn } from '@solana/wallet-standard-util';
import bs58 from 'bs58';

import { setNativeVaultSecurityForTests } from '@/services/security/nativeVaultSecurity';
import type { SerializedSiwsOutput } from '@/services/siws';
import { base58ToBytes, base64ToBytes, bytesToBase64 } from '@/services/solana/codec';
import type { SendTransactionOptions } from '@/services/solana/rpcClient';
import { dappRequestStore, type DappRequest } from '@/shared/dapp/dappRequestStore';

import {
  mwaAuthStorage,
  mwaService,
  setMwaRuntimeDepsForTests,
  setMwaStorageBackendForTests,
  setNativeMwaBridgeForTests,
  type MwaAuthorizedDappDto,
  type MwaNativeRequestEvent,
  type MwaRejectReasonCode,
  type MwaSignInResultDto,
  type NativeMobileWalletAdapterBridge,
} from '../index';

const TEST_PRIVKEY = new Uint8Array(32).fill(23);

const TEST_PUBKEY_BYTES = ed25519.getPublicKey(TEST_PRIVKEY);

const TEST_PUBKEY_BASE58 = bs58.encode(TEST_PUBKEY_BYTES);

const TEST_PUBKEY_BASE64 = bytesToBase64(TEST_PUBKEY_BYTES);

const OTHER_PRIVKEY = new Uint8Array(32).fill(41);

const OTHER_PUBKEY_BYTES = ed25519.getPublicKey(OTHER_PRIVKEY);

const OTHER_PUBKEY_BASE58 = bs58.encode(OTHER_PUBKEY_BYTES);

function buildValidUnsignedTransactionBase64(feePayerBase58: string): string {
  // SAFETY: Deterministic 32-byte Base58 strings used as branded `@solana/kit` `Address` / `Blockhash` in tests.
  const feePayer = feePayerBase58 as Address;
  // SAFETY: System program 32-byte all-zero Base58 address `11111111111111111111111111111111`.
  const systemProgram = '11111111111111111111111111111111' as Address;
  // SAFETY: Valid 32-byte Base58 blockhash string for deterministic transaction encoding.
  const lifetimeToken = TEST_PUBKEY_BASE58 as Blockhash;

  const messageBytes = new Uint8Array(
    getCompiledTransactionMessageEncoder().encode({
      version: 'legacy',
      header: {
        numSignerAccounts: 1,
        numReadonlySignerAccounts: 0,
        numReadonlyNonSignerAccounts: 1,
      },
      staticAccounts: [feePayer, systemProgram],
      lifetimeToken,
      instructions: [
        {
          programAddressIndex: 1,
          accountIndices: [0],
          data: new Uint8Array([2, 0, 0, 0]),
        },
      ],
    })
  );

  // Solana wire envelope: compact-u16 length `1` (1 byte) + 64-byte empty Ed25519 signature slot + compiled message
  const wireBytes = new Uint8Array(1 + 64 + messageBytes.length);
  wireBytes[0] = 1;
  wireBytes.set(messageBytes, 65);

  return bytesToBase64(wireBytes);
}

type SignedWireTxFixture = {
  signedTxBase64: string;
  signatureBase58: string;
};

function signWireTransactionForTest(txBase64: string): SignedWireTxFixture {
  const raw = base64ToBytes(txBase64);
  // Compact-u16 `1` signature prefix (1 byte) + 64-byte signature slot + compiled message bytes
  const messageBytes = raw.slice(65);
  const sigBytes = ed25519.sign(messageBytes, TEST_PRIVKEY);
  const signedWire = new Uint8Array(raw.length);
  signedWire.set(raw, 0);
  signedWire.set(sigBytes, 1);

  return {
    signedTxBase64: bytesToBase64(signedWire),
    signatureBase58: bs58.encode(sigBytes),
  };
}

class FakeNativeMwaBridge implements NativeMobileWalletAdapterBridge {
  readonly emitter = new EventEmitter();

  pendingColdStartRequest: MwaNativeRequestEvent | null = null;

  authorizedResults: Array<{
    requestId: string;
    publicKeyBase64: string;
    displayAddress: string;
    accountLabel: string;
    chains: string[];
    features: string[];
    signInResult: MwaSignInResultDto | null;
  }> = [];

  signedPayloadsResults: Array<{
    requestId: string;
    signedPayloadsBase64: string[];
  }> = [];

  signedAndSentResults: Array<{
    requestId: string;
    signaturesBase64: string[];
  }> = [];

  rejections: Array<{
    requestId: string;
    reasonCode: MwaRejectReasonCode;
    validMask: boolean[] | null;
    submittedSignaturesBase64: (string | null)[] | null;
    errorMessage: string | null;
  }> = [];

  storedDapps: MwaAuthorizedDappDto[] = [];

  clearedCount = 0;

  syncedActiveAddress: string | null = null;

  async consumePendingRequest(): Promise<MwaNativeRequestEvent | null> {
    const req = this.pendingColdStartRequest;
    this.pendingColdStartRequest = null;

    return req;
  }

  async resolveAuthorize(
    requestId: string,
    publicKeyBase64: string,
    displayAddress: string,
    accountLabel: string,
    chains: string[],
    features: string[],
    signInResult: MwaSignInResultDto | null
  ): Promise<boolean> {
    this.authorizedResults.push({
      requestId,
      publicKeyBase64,
      displayAddress,
      accountLabel,
      chains,
      features,
      signInResult,
    });

    return true;
  }

  async resolveSignPayloads(requestId: string, signedPayloadsBase64: string[]): Promise<boolean> {
    this.signedPayloadsResults.push({ requestId, signedPayloadsBase64 });

    return true;
  }

  async resolveSignAndSendTransactions(
    requestId: string,
    signaturesBase64: string[]
  ): Promise<boolean> {
    this.signedAndSentResults.push({ requestId, signaturesBase64 });

    return true;
  }

  async rejectRequest(
    requestId: string,
    reasonCode: MwaRejectReasonCode,
    validMask: boolean[] | null,
    submittedSignaturesBase64: (string | null)[] | null,
    errorMessage: string | null
  ): Promise<boolean> {
    this.rejections.push({
      requestId,
      reasonCode,
      validMask,
      submittedSignaturesBase64,
      errorMessage,
    });

    return true;
  }

  async listAuthorizedDapps(): Promise<MwaAuthorizedDappDto[]> {
    return [...this.storedDapps];
  }

  async revokeAuthorizedDapp(identityKey: string): Promise<boolean> {
    const before = this.storedDapps.length;
    this.storedDapps = this.storedDapps.filter((d) => d.identityKey !== identityKey);

    return this.storedDapps.length < before;
  }

  async clearAllAuthorizations(): Promise<boolean> {
    this.clearedCount += 1;
    this.storedDapps = [];

    return true;
  }

  async setActiveWalletAddress(addressBase58: string | null): Promise<boolean> {
    this.syncedActiveAddress = addressBase58;

    return true;
  }

  addListener<TPayload>(eventName: string, listener: (event: TPayload) => void) {
    this.emitter.on(eventName, listener);

    return {
      remove: () => {
        this.emitter.off(eventName, listener);
      },
    };
  }
}

async function flushMicrotasks(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('Solana Mobile Wallet Adapter 2.0 (MWA) + Hardware Provenance + 1-Tap SIWS E2E', () => {
  let fakeBridge: FakeNativeMwaBridge;
  let vaultLocked = false;
  let activeAddress: string | null = TEST_PUBKEY_BASE58;
  let sentTransactions: Array<{ txBase64: string; options?: SendTransactionOptions }>;
  let sendTxHandler: (txBase64: string, options?: SendTransactionOptions) => Promise<string>;
  const storageMap = new Map<string, string>();
  const surfacedErrors: Array<{ title: string; message: string }> = [];
  let unsubErrorListener: (() => void) | null = null;

  beforeEach(() => {
    vaultLocked = false;
    activeAddress = TEST_PUBKEY_BASE58;
    sentTransactions = [];
    storageMap.clear();
    surfacedErrors.length = 0;

    setNativeVaultSecurityForTests({
      derivePbkdf2Sha512Hex: async () => '00'.repeat(32),
      hardwareSeal: async (pt) => `hw1:iv:${Buffer.from(pt, 'utf8').toString('base64')}`,
      hardwareOpen: async (sealed) => {
        const body = sealed.split(':')[2] ?? '';

        return Buffer.from(body, 'base64').toString('utf8');
      },
      biometricSeal: async (pt) => `bio1:iv:${Buffer.from(pt, 'utf8').toString('base64')}`,
      biometricOpen: async (sealed) => {
        const body = sealed.split(':')[2] ?? '';

        return Buffer.from(body, 'base64').toString('utf8');
      },
      clearBiometricKey: async () => true,
      getPinLockoutRemainingMs: async () => 0,
      recordPinFailure: async () => ({ failedAttempts: 0, lockoutMs: 0 }),
      resetPinFailures: async () => true,
      setWindowSecure: async () => true,
    });

    setMwaStorageBackendForTests({
      getString: (k) => storageMap.get(k),
      set: (k, v) => {
        storageMap.set(k, v);
      },
      remove: (k) => {
        storageMap.delete(k);
      },
    });
    mwaAuthStorage.clearAll();

    sendTxHandler = async (txBase64, options) => {
      sentTransactions.push({ txBase64, options });
      const sigBytes = base64ToBytes(txBase64).slice(1, 65);

      return bs58.encode(sigBytes);
    };

    setMwaRuntimeDepsForTests({
      isVaultLocked: () => vaultLocked,
      getActiveAddress: async () => activeAddress,
      getActiveAccountLabel: () => 'Seeker Vault 1',
      sendTransaction: (txBase64, options) => sendTxHandler(txBase64, options),
      getSignatureStatuses: async () => [
        {
          slot: 123,
          confirmations: 1,
          err: null,
          confirmationStatus: 'confirmed',
        },
      ],
    });

    fakeBridge = new FakeNativeMwaBridge();
    setNativeMwaBridgeForTests(fakeBridge);
    unsubErrorListener = mwaService.subscribeErrors((title, message) => {
      surfacedErrors.push({ title, message });
    });
  });

  afterEach(() => {
    unsubErrorListener?.();
    unsubErrorListener = null;
    mwaService.teardownForTests();
    dappRequestStore.rejectAllPending('Test cleanup');
    setNativeMwaBridgeForTests(null);
    setMwaRuntimeDepsForTests(null);
    setMwaStorageBackendForTests(null);
    setNativeVaultSecurityForTests(null);
  });

  it('seals MWA provenance with StrongBox hw1:, caches unlocked reads, scrubs on lock, and rejects unsealed downgrades', async () => {
    let hardwareOpenCount = 0;

    setNativeVaultSecurityForTests({
      derivePbkdf2Sha512Hex: async () => '00'.repeat(32),
      hardwareSeal: async (pt) => `hw1:iv:${Buffer.from(pt, 'utf8').toString('base64')}`,
      hardwareOpen: async (sealed) => {
        hardwareOpenCount += 1;

        return Buffer.from(sealed.split(':')[2] ?? '', 'base64').toString('utf8');
      },
      biometricSeal: async (pt) => `bio1:iv:${pt}`,
      biometricOpen: async () => null,
      clearBiometricKey: async () => true,
      getPinLockoutRemainingMs: async () => 0,
      recordPinFailure: async () => ({ failedAttempts: 0, lockoutMs: 0 }),
      resetPinFailures: async () => true,
      setWindowSecure: async () => true,
    });

    await mwaAuthStorage.recordAuthorization({
      identityKey: 'Privy|https://demo.privy.io',
      name: 'Privy',
      uri: 'https://demo.privy.io',
      hostname: 'demo.privy.io',
      callingPackage: 'io.privy.demo',
      associationSource: 'android-app',
      verifyValidation: 'VALID',
      isLocallyVerifiedHttpsOrigin: true,
      publicKey: TEST_PUBKEY_BASE58,
      authorizedAt: 1_700_000_000_000,
    });

    const rawCipher = storageMap.get('mwa.sealed_provenance.v1');
    expect(rawCipher?.startsWith('hw1:')).toBe(true);
    expect(rawCipher?.includes('demo.privy.io')).toBe(false);

    // Warm cache hit does not invoke hardwareOpen
    const cached = await mwaAuthStorage.getProvenance('Privy|https://demo.privy.io');
    expect(cached?.callingPackage).toBe('io.privy.demo');
    expect(hardwareOpenCount).toBe(0);

    // Wiping RAM cache forces StrongBox hardwareOpen on next read
    mwaAuthStorage.wipeMemoryCache();
    const reopened = await mwaAuthStorage.getProvenance('Privy|https://demo.privy.io');
    expect(reopened?.verifyValidation).toBe('VALID');
    expect(hardwareOpenCount).toBe(1);

    // Unsealed plaintext tampering fails closed
    mwaAuthStorage.wipeMemoryCache();
    storageMap.set('mwa.sealed_provenance.v1', '{"tampered":true}');
    await expect(mwaAuthStorage.getProvenance('Privy|https://demo.privy.io')).rejects.toThrow(
      'Refusing unsealed MWA provenance payload'
    );
  });

  it('completes MWA 2.0 1-tap authorize + sign_in_payload (Privy / Dynamic SIWS) and passes official verifySignIn', async () => {
    await mwaService.init();

    const capturedRequests: DappRequest[] = [];

    const unsubInbound = dappRequestStore.subscribeInboundRequests((req) => {
      capturedRequests.push(req);
      const input: SolanaSignInInput = req.params.signInInput ?? {};

      const messageText = createSignInMessageText({
        domain: input.domain ?? 'app.dynamic.xyz',
        address: TEST_PUBKEY_BASE58,
        statement: input.statement,
        uri: input.uri,
        version: input.version,
        chainId: input.chainId,
        nonce: input.nonce,
        issuedAt: input.issuedAt,
      });

      const msgBytes = new TextEncoder().encode(messageText);
      const sigBytes = ed25519.sign(msgBytes, TEST_PRIVKEY);

      const serialized: SerializedSiwsOutput = {
        account: {
          address: TEST_PUBKEY_BASE58,
          publicKeyBase58: TEST_PUBKEY_BASE58,
          chains: ['solana:mainnet'],
          features: ['solana:signIn'],
        },
        signedMessageBase64: bytesToBase64(msgBytes),
        signatureBase58: bs58.encode(sigBytes),
        signatureType: 'ed25519',
      };

      dappRequestStore.resolve(req.id, 'signIn', serialized);
    });

    const siwsInput: SolanaSignInInput = {
      domain: 'app.dynamic.xyz',
      statement: 'Sign in to Dynamic with Otaku on Solana Seeker.',
      uri: 'https://app.dynamic.xyz/login',
      version: '1',
      chainId: 'mainnet',
      nonce: 'DynamicNonce987654',
      issuedAt: '2026-12-12T11:00:00.000Z',
    };

    fakeBridge.emitter.emit('onMwaRequest', {
      requestId: 'mwa-auth-siws-1',
      sessionToken: 'sess-dynamic-1',
      method: 'authorize',
      identityName: 'Dynamic',
      identityUri: 'https://app.dynamic.xyz',
      iconRelativeUri: '/favicon.ico',
      chain: 'solana:mainnet',
      signInPayload: siwsInput,
      verifyValidation: 'VALID',
      isLocallyVerifiedHttpsOrigin: true,
      verifiedOriginUrl: 'https://app.dynamic.xyz',
      associationSource: 'android-app',
      callingPackage: 'xyz.dynamic.app',
    } satisfies MwaNativeRequestEvent);

    await flushMicrotasks();
    unsubInbound();

    expect(capturedRequests.length).toBe(1);
    expect(capturedRequests[0]?.transport).toBe('mwa');
    expect(capturedRequests[0]?.method).toBe('signIn');
    expect(capturedRequests[0]?.verifyInfo?.callingPackage).toBe('xyz.dynamic.app');
    expect(capturedRequests[0]?.verifyInfo?.isLocallyVerifiedHttpsOrigin).toBe(true);

    expect(fakeBridge.authorizedResults.length).toBe(1);
    const resolved = fakeBridge.authorizedResults[0];
    expect(resolved?.displayAddress).toBe(TEST_PUBKEY_BASE58);
    expect(resolved?.accountLabel).toBe('Seeker Vault 1');
    // MWA 2.0 Spec §656 & §782: `accounts[].features` must strictly be a subset of optional `get_capabilities.features`
    expect(resolved?.features).toEqual(['solana:signTransactions', 'solana:signInWithSolana']);
    expect(fakeBridge.syncedActiveAddress).toBe(TEST_PUBKEY_BASE58);
    expect(resolved?.signInResult).not.toBeNull();

    // Verify returned MWA `SignInResult` against official `@solana/wallet-standard-util` `verifySignIn`!
    const siwsResult = resolved!.signInResult!;

    const standardOutput: SolanaSignInOutput = {
      account: {
        address: TEST_PUBKEY_BASE58,
        publicKey: base64ToBytes(siwsResult.publicKeyBase64),
        chains: ['solana:mainnet'],
        features: ['solana:signIn'],
      },
      signedMessage: base64ToBytes(siwsResult.signedMessageBase64),
      signature: base64ToBytes(siwsResult.signatureBase64),
      signatureType: 'ed25519',
    };

    expect(verifySignIn(siwsInput, standardOutput)).toBe(true);
  });

  it('returns spec-compliant message || 64-byte-signature payloads for MWA sign_messages and hard-blocks disguised transactions', async () => {
    await mwaService.init();

    const unsubInbound = dappRequestStore.subscribeInboundRequests((req) => {
      if (req.params.messages) {
        const signatures = req.params.messages.map((arr) =>
          bs58.encode(ed25519.sign(Uint8Array.from(arr), TEST_PRIVKEY))
        );

        dappRequestStore.resolve(req.id, 'signMessage', {
          signatures,
          publicKey: TEST_PUBKEY_BASE58,
        });

        return;
      }

      const raw = Array.isArray(req.params.message)
        ? Uint8Array.from(req.params.message)
        : new TextEncoder().encode(req.params.message ?? '');

      dappRequestStore.resolve(req.id, 'signMessage', {
        signature: bs58.encode(ed25519.sign(raw, TEST_PRIVKEY)),
        publicKey: TEST_PUBKEY_BASE58,
      });
    });

    const msg1 = new TextEncoder().encode('Approve Privy off-chain action #1');
    const msg2 = new TextEncoder().encode('Approve Privy off-chain action #2');

    fakeBridge.emitter.emit('onMwaRequest', {
      requestId: 'mwa-sign-msg-batch',
      sessionToken: 'sess-msg-1',
      method: 'sign_messages',
      identityName: 'Privy',
      identityUri: 'https://privy.io',
      chain: 'solana:mainnet',
      authorizedAddressesBase64: [TEST_PUBKEY_BASE64],
      payloadsBase64: [bytesToBase64(msg1), bytesToBase64(msg2)],
    } satisfies MwaNativeRequestEvent);

    await flushMicrotasks();

    expect(fakeBridge.signedPayloadsResults.length).toBe(1);
    const returned = fakeBridge.signedPayloadsResults[0]!.signedPayloadsBase64;
    expect(returned.length).toBe(2);

    // Verify MWA 2.0 wire contract: `signed_payload == messageBytes || 64-byte-signature`
    const signedPayload1 = base64ToBytes(returned[0]!);
    expect(signedPayload1.length).toBe(msg1.length + 64);
    expect(signedPayload1.slice(0, msg1.length)).toEqual(msg1);
    const detachedSig1 = signedPayload1.slice(msg1.length);
    expect(ed25519.verify(detachedSig1, msg1, TEST_PUBKEY_BYTES)).toBe(true);

    // Now attempt to smuggle a valid Solana wire transaction inside message #2 of `sign_messages`!
    const disguisedTxBytes = base64ToBytes(buildValidUnsignedTransactionBase64(TEST_PUBKEY_BASE58));

    fakeBridge.emitter.emit('onMwaRequest', {
      requestId: 'mwa-smuggle-attempt',
      sessionToken: 'sess-msg-2',
      method: 'sign_messages',
      identityName: 'Evil dApp',
      identityUri: 'https://evil.example',
      chain: 'solana:mainnet',
      authorizedAddressesBase64: [TEST_PUBKEY_BASE64],
      payloadsBase64: [bytesToBase64(msg1), bytesToBase64(disguisedTxBytes)],
    } satisfies MwaNativeRequestEvent);

    await flushMicrotasks();
    unsubInbound();

    expect(fakeBridge.rejections.length).toBe(1);
    expect(fakeBridge.rejections[0]?.requestId).toBe('mwa-smuggle-attempt');
    expect(fakeBridge.rejections[0]?.reasonCode).toBe('invalid_payloads');
    expect(fakeBridge.rejections[0]?.validMask).toEqual([true, false]);
    expect(surfacedErrors.some((e) => e.title.includes('Disguised Transaction Blocked'))).toBe(
      true
    );

    // MWA 2.0 Spec §917: `sign_messages.addresses` containing ANY unauthorized address fails closed
    fakeBridge.emitter.emit('onMwaRequest', {
      requestId: 'mwa-unauthorized-second-signer',
      sessionToken: 'sess-msg-3',
      method: 'sign_messages',
      identityName: 'Evil dApp',
      identityUri: 'https://evil.example',
      chain: 'solana:mainnet',
      addressesBase64: [TEST_PUBKEY_BASE64, bytesToBase64(OTHER_PUBKEY_BYTES)],
      authorizedAddressesBase64: [TEST_PUBKEY_BASE64],
      payloadsBase64: [bytesToBase64(msg1)],
    } satisfies MwaNativeRequestEvent);

    await flushMicrotasks();
    expect(
      fakeBridge.rejections.find((r) => r.requestId === 'mwa-unauthorized-second-signer')
        ?.reasonCode
    ).toBe('authorization_not_valid');
  });

  it('handles sign_and_send_transactions options, reports invalid_payloads for wrong signer, and reports not_submitted on partial RPC failure', async () => {
    await mwaService.init();

    const tx1Base64 = buildValidUnsignedTransactionBase64(TEST_PUBKEY_BASE58);
    const tx2Base64 = buildValidUnsignedTransactionBase64(TEST_PUBKEY_BASE58);
    const wrongSignerTxBase64 = buildValidUnsignedTransactionBase64(OTHER_PUBKEY_BASE58);

    const unsubInbound = dappRequestStore.subscribeInboundRequests((req) => {
      if (req.method === 'signAndSendTransaction' && req.params.transaction) {
        const { signedTxBase64 } = signWireTransactionForTest(req.params.transaction);
        void sendTxHandler(signedTxBase64, {
          skipPreflight: req.params.options?.skipPreflight,
          maxRetries: req.params.options?.maxRetries,
          minContextSlot: req.params.options?.minContextSlot,
          preflightCommitment: req.params.options?.commitment,
        }).then((sigBase58) => {
          dappRequestStore.resolve(req.id, 'signAndSendTransaction', sigBase58);
        });

        return;
      }

      if (req.method === 'signAllTransactions' && req.params.transactions) {
        const signed = req.params.transactions.map(
          (t) => signWireTransactionForTest(t).signedTxBase64
        );

        dappRequestStore.resolve(req.id, 'signAllTransactions', signed);
      }
    });

    // 1. Single tx `sign_and_send_transactions` forwards RPC options and returns 64-byte Base64 signature
    fakeBridge.emitter.emit('onMwaRequest', {
      requestId: 'mwa-sas-single',
      sessionToken: 'sess-sas-1',
      method: 'sign_and_send_transactions',
      identityName: 'Jupiter',
      identityUri: 'https://jup.ag',
      chain: 'solana:mainnet',
      authorizedAddressesBase64: [TEST_PUBKEY_BASE64],
      payloadsBase64: [tx1Base64],
      minContextSlot: 299_100_000,
      commitment: 'confirmed',
      skipPreflight: true,
      maxRetries: 3,
    } satisfies MwaNativeRequestEvent);

    await flushMicrotasks();

    expect(fakeBridge.signedAndSentResults.length).toBe(1);

    const singleSigBytes = base64ToBytes(
      fakeBridge.signedAndSentResults[0]!.signaturesBase64[0]!
    );

    expect(singleSigBytes.length).toBe(64);
    expect(sentTransactions[0]?.options).toEqual({
      skipPreflight: true,
      maxRetries: 3,
      minContextSlot: 299_100_000,
      preflightCommitment: 'confirmed',
    });

    // 2. Wrong-signer tx fails closed with `invalid_payloads` mask `[false]`
    fakeBridge.emitter.emit('onMwaRequest', {
      requestId: 'mwa-sas-wrong-signer',
      sessionToken: 'sess-sas-2',
      method: 'sign_transactions',
      identityName: 'Jupiter',
      identityUri: 'https://jup.ag',
      chain: 'solana:mainnet',
      authorizedAddressesBase64: [TEST_PUBKEY_BASE64],
      payloadsBase64: [wrongSignerTxBase64],
    } satisfies MwaNativeRequestEvent);

    await flushMicrotasks();
    expect(fakeBridge.rejections[0]?.reasonCode).toBe('invalid_payloads');
    expect(fakeBridge.rejections[0]?.validMask).toEqual([false]);

    // 3. Batch `sign_and_send_transactions` where tx #1 succeeds and tx #2 fails RPC broadcast -> `not_submitted` `[sig1, null]`
    let callIdx = 0;
    sendTxHandler = async (txBase64) => {
      callIdx += 1;

      if (callIdx === 2) {
        throw new Error('RPC blockhash expired on second transaction');
      }

      const sigBytes = base64ToBytes(txBase64).slice(1, 65);

      return bs58.encode(sigBytes);
    };

    fakeBridge.emitter.emit('onMwaRequest', {
      requestId: 'mwa-sas-partial-fail',
      sessionToken: 'sess-sas-3',
      method: 'sign_and_send_transactions',
      identityName: 'Jupiter',
      identityUri: 'https://jup.ag',
      chain: 'solana:mainnet',
      authorizedAddressesBase64: [TEST_PUBKEY_BASE64],
      payloadsBase64: [tx1Base64, tx2Base64],
    } satisfies MwaNativeRequestEvent);

    await flushMicrotasks();
    unsubInbound();

    const partialRejection = fakeBridge.rejections.find(
      (r) => r.requestId === 'mwa-sas-partial-fail'
    );

    expect(partialRejection?.reasonCode).toBe('not_submitted');
    expect(partialRejection?.submittedSignaturesBase64?.length).toBe(2);
    expect(partialRejection?.submittedSignaturesBase64?.[0]).not.toBeNull();
    expect(partialRejection?.submittedSignaturesBase64?.[1]).toBeNull();
  });

  it('queues cold-start MWA requests while vault is locked, flushes on unlock, and cancels pending modal on session teardown', async () => {
    vaultLocked = true;

    fakeBridge.pendingColdStartRequest = {
      requestId: 'mwa-cold-connect',
      sessionToken: 'sess-cold-1',
      method: 'authorize',
      identityName: 'Privy Mobile',
      identityUri: 'https://privy.io',
      chain: 'solana:mainnet',
      verifyValidation: 'UNKNOWN',
      isLocallyVerifiedHttpsOrigin: false,
      associationSource: 'local-browser',
    };

    const modalRequests: DappRequest[] = [];

    const unsubInbound = dappRequestStore.subscribeInboundRequests((req) => {
      modalRequests.push(req);
    });

    await mwaService.init();
    await flushMicrotasks();

    // Must not surface modal while vault is locked!
    expect(modalRequests.length).toBe(0);

    // Unlock vault -> queued cold-start MWA request flushes immediately
    vaultLocked = false;
    const flushPromise = mwaService.notifyVaultUnlocked();
    await flushMicrotasks();

    expect(modalRequests.length).toBe(1);
    expect(modalRequests[0]?.method).toBe('connect');

    // Simulate external dApp closing the WebSocket session before user taps Connect
    fakeBridge.emitter.emit('onMwaSessionTerminated', {
      sessionToken: 'sess-cold-1',
    });

    await flushPromise;
    await flushMicrotasks();
    unsubInbound();

    expect(dappRequestStore.get(modalRequests[0]!.id)).toBeNull();
    expect(fakeBridge.rejections[0]?.requestId).toBe('mwa-cold-connect');
    expect(fakeBridge.rejections[0]?.reasonCode).toBe('decline');
    expect(base58ToBytes(TEST_PUBKEY_BASE58).length).toBe(32);
  });
});
