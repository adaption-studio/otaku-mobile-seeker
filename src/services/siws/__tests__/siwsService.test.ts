import { describe, expect, it } from 'bun:test';

import { ed25519 } from '@noble/curves/ed25519.js';
import { getCompiledTransactionMessageEncoder, type Address, type Blockhash } from '@solana/kit';
import { createSignInMessageText, verifySignIn } from '@solana/wallet-standard-util';
import bs58 from 'bs58';

import {
  SiwsSecurityError,
  assertNotDisguisedTransaction,
  executeVerifiedSiwsSignIn,
  inspectMessageForSiws,
  prepareVerifiedSiwsRequest,
} from '../siwsService';

const TEST_PRIVATE_KEY = new Uint8Array(32).fill(7);

const TEST_PUBLIC_KEY_BYTES = ed25519.getPublicKey(TEST_PRIVATE_KEY);

const TEST_ADDRESS = bs58.encode(TEST_PUBLIC_KEY_BYTES);

const OTHER_ADDRESS = bs58.encode(ed25519.getPublicKey(new Uint8Array(32).fill(9)));

async function signWithTestKey(message: Uint8Array) {
  const sig = ed25519.sign(message, TEST_PRIVATE_KEY);

  return {
    signature: sig,
    signatureBase58: bs58.encode(sig),
    publicKey: TEST_ADDRESS,
  };
}

describe('siwsService (Official Sign-In With Solana + Anti-Smuggling)', () => {
  const fixedNow = Date.parse('2026-12-12T10:00:00.000Z');

  it('executes minimal SolanaSignInInput and passes official verifySignIn 1:1 without injecting unrequested fields', async () => {
    const dappInput = {
      statement: 'Sign in to Jupiter Exchange',
      nonce: 'n8F39xLpQ21z',
    };

    const { output, serialized, messageText } = await executeVerifiedSiwsSignIn(
      dappInput,
      'https://jup.ag/swap/SOL-USDC',
      TEST_ADDRESS,
      fixedNow,
      signWithTestKey
    );

    expect(verifySignIn(dappInput, output)).toBe(true);
    expect(output.account.address).toBe(TEST_ADDRESS);
    expect(serialized.account.address).toBe(TEST_ADDRESS);
    expect(messageText).toContain('jup.ag wants you to sign in with your Solana account:');
    expect(messageText).toContain('Nonce: n8F39xLpQ21z');
    expect(messageText).not.toContain('Version:');
  });

  it('executes full EIP-4361 / CAIP-122 SolanaSignInInput and passes official verifySignIn', async () => {
    const fullInput = {
      domain: 'jup.ag',
      address: TEST_ADDRESS,
      statement: 'Authenticate your Solana Seeker wallet with Jupiter.',
      uri: 'https://jup.ag/login',
      version: '1',
      chainId: 'mainnet',
      nonce: 'secureNonce998877',
      issuedAt: '2026-12-12T09:59:00.000Z',
      expirationTime: '2026-12-12T10:15:00.000Z',
      resources: ['https://jup.ag/terms'],
    };

    const { output } = await executeVerifiedSiwsSignIn(
      fullInput,
      'https://jup.ag/login',
      TEST_ADDRESS,
      fixedNow,
      signWithTestKey
    );

    expect(verifySignIn(fullInput, output)).toBe(true);
  });

  it('blocks non-HTTPS origins, spoofed domains, cross-origin URIs, mismatched addresses, and expired challenges', () => {
    expect(() =>
      prepareVerifiedSiwsRequest({ nonce: '12345678' }, 'http://jup.ag', TEST_ADDRESS, fixedNow)
    ).toThrow(SiwsSecurityError);

    expect(() =>
      prepareVerifiedSiwsRequest(
        { domain: 'jup.ag', nonce: '12345678' },
        'https://jup-airdrop-claim.xyz',
        TEST_ADDRESS,
        fixedNow
      )
    ).toThrow('does not match verified origin');

    expect(() =>
      prepareVerifiedSiwsRequest(
        { uri: 'https://evil.xyz/steal', nonce: '12345678' },
        'https://jup.ag',
        TEST_ADDRESS,
        fixedNow
      )
    ).toThrow('does not belong to origin');

    expect(() =>
      prepareVerifiedSiwsRequest(
        { address: OTHER_ADDRESS, nonce: '12345678' },
        'https://jup.ag',
        TEST_ADDRESS,
        fixedNow
      )
    ).toThrow('does not match the active wallet account');

    expect(() =>
      prepareVerifiedSiwsRequest(
        {
          nonce: '12345678',
          expirationTime: '2026-12-12T09:55:00.000Z',
        },
        'https://jup.ag',
        TEST_ADDRESS,
        fixedNow
      )
    ).toThrow('expired');
  });

  it('detects SIWS inside raw signMessage payloads and enforces WalletConnect VerifyContext phishing checks', () => {
    const validSiwsText = createSignInMessageText({
      domain: 'tensor.trade',
      address: TEST_ADDRESS,
      statement: 'Sign in to Tensor',
      uri: 'https://tensor.trade',
      version: '1',
      nonce: 'abc12345',
      issuedAt: '2026-12-12T09:58:00.000Z',
    });

    const verifiedOk = inspectMessageForSiws(
      validSiwsText,
      TEST_ADDRESS,
      {
        isLocallyVerifiedHttpsOrigin: false,
        claimedOriginUrl: 'https://tensor.trade',
        verifyValidation: 'VALID',
        verifiedOriginUrl: 'https://tensor.trade',
        isScam: false,
      },
      fixedNow
    );

    expect(verifiedOk.isSiws).toBe(true);
    expect(verifiedOk.riskLevel).toBe('verified');
    expect(verifiedOk.blockingError).toBeNull();

    const spoofedPhish = inspectMessageForSiws(
      validSiwsText,
      TEST_ADDRESS,
      {
        isLocallyVerifiedHttpsOrigin: false,
        claimedOriginUrl: 'https://tensor.trade',
        verifyValidation: 'VALID',
        verifiedOriginUrl: 'https://tensor-drainer.xyz',
        isScam: false,
      },
      fixedNow
    );

    expect(spoofedPhish.riskLevel).toBe('mismatch');
    expect(spoofedPhish.blockingError).toContain('Phishing Alert');

    const flaggedScam = inspectMessageForSiws(
      validSiwsText,
      TEST_ADDRESS,
      {
        isLocallyVerifiedHttpsOrigin: false,
        claimedOriginUrl: 'https://tensor.trade',
        verifyValidation: 'INVALID',
        isScam: true,
      },
      fixedNow
    );

    expect(flaggedScam.riskLevel).toBe('scam');
    expect(flaggedScam.blockingError).toContain('scam');
  });

  it('blocks disguised compiled Solana transaction messageBytes inside signMessage requests', () => {
    const encoder = getCompiledTransactionMessageEncoder();
    // SAFETY: Valid Base58 32-byte Solana addresses/blockhash for transaction encoding test.
    const signerAddr = TEST_ADDRESS as Address;
    // SAFETY: Valid Base58 32-byte recipient/program address for transaction encoding test.
    const systemProg = OTHER_ADDRESS as Address;
    // SAFETY: Valid Base58 32-byte recent blockhash for compiled transaction message test.
    const recentBlockhash = TEST_ADDRESS as Blockhash;

    const compiledTxBytes = new Uint8Array(
      encoder.encode({
        version: 'legacy',
        header: {
          numSignerAccounts: 1,
          numReadonlySignerAccounts: 0,
          numReadonlyNonSignerAccounts: 1,
        },
        staticAccounts: [signerAddr, systemProg],
        lifetimeToken: recentBlockhash,
        instructions: [
          {
            programAddressIndex: 1,
            accountIndices: [0],
            data: new Uint8Array([2, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0]),
          },
        ],
      })
    );

    expect(() => assertNotDisguisedTransaction(compiledTxBytes, TEST_ADDRESS)).toThrow(
      'Blocked a disguised Solana transaction'
    );

    // Also blocks Versioned v0 (0x80) and SIMD-0385 Transaction v1 (0x81) compiled messages
    const v0Bytes = new Uint8Array(
      encoder.encode({
        version: 0,
        header: {
          numSignerAccounts: 1,
          numReadonlySignerAccounts: 0,
          numReadonlyNonSignerAccounts: 1,
        },
        staticAccounts: [signerAddr, systemProg],
        lifetimeToken: recentBlockhash,
        instructions: [
          {
            programAddressIndex: 1,
            accountIndices: [0],
            data: new Uint8Array([1, 2, 3, 4]),
          },
        ],
        addressTableLookups: [],
      })
    );

    expect(() => assertNotDisguisedTransaction(v0Bytes, TEST_ADDRESS)).toThrow(
      'Blocked a disguised Solana transaction'
    );

    const v1Bytes = new Uint8Array(80);
    v1Bytes[0] = 0x81; // SIMD-0385 v1 prefix
    v1Bytes[1] = 1; // 1 required signer
    v1Bytes[2] = 0;
    v1Bytes[3] = 1;
    v1Bytes.set(TEST_PUBLIC_KEY_BYTES, 8);
    expect(() => assertNotDisguisedTransaction(v1Bytes, TEST_ADDRESS)).toThrow(
      'Blocked a disguised Solana transaction'
    );

    // Blocks raw arbitrary binary / NUL-byte blind-signing payloads (fail-closed)
    const rawBinary = new Uint8Array([0x13, 0x00, 0xfe, 0xab, 0x42, 0x07]);
    expect(() => assertNotDisguisedTransaction(rawBinary, TEST_ADDRESS)).toThrow(
      'Blocked unverified binary payload'
    );

    // Permits official sRFC-3 `\xffsolana offchain` domain-separated off-chain messages
    const srfc3Header = new Uint8Array([
      0xff, 0x73, 0x6f, 0x6c, 0x61, 0x6e, 0x61, 0x20,
      0x6f, 0x66, 0x66, 0x63, 0x68, 0x61, 0x69, 0x6e,
      0x00, 0x4f, 0x74, 0x61, 0x6b, 0x75,
    ]);

    expect(() => assertNotDisguisedTransaction(srfc3Header, TEST_ADDRESS)).not.toThrow();

    const normalUtf8 = new TextEncoder().encode('Welcome to Otaku! Nonce: 948102');
    expect(() => assertNotDisguisedTransaction(normalUtf8, TEST_ADDRESS)).not.toThrow();
  });
});
