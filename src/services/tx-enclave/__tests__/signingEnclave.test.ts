import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import {
  getCompiledTransactionMessageEncoder,
  getTransactionEncoder,
  type Address,
  type Blockhash,
  type SignatureBytes,
} from '@solana/kit';

import { bytesToBase64 } from '@/services/solana/codec';
import { SYSTEM_PROGRAM_ID } from '@/services/tx-firewall/instructionFirewall';

mock.module('@/services/solana/rpcClient', () => ({
  rpcClient: {
    getMultipleAccounts: async () => [],
    sendTransaction: async () => 'sig',
  },
}));

mock.module('@/services/vault/secureKeychain', () => ({
  SecureKeychain: {
    getBiometricSecret: async () => null,
  },
}));

mock.module('@/services/vault', () => ({
  vaultService: {
    isLocked: () => true,
    unlock: async () => false,
    lock: () => {},
  },
}));

const {
  constantTimeEqualHex,
  setSigningEnclaveDepsForTests,
  signingEnclave,
  SigningEnclaveError,
} = await import('../signingEnclave');

const SIGNER = '11111111111111111111111111111112';

const RECIPIENT = '11111111111111111111111111111113';

// SAFETY: Valid Base58 dummy blockhash fixture for unit tests.
const DUMMY_BLOCKHASH = '11111111111111111111111111111111' as Blockhash;

function makeTransferTxBase64(): string {
  const accounts = [SIGNER, RECIPIENT, SYSTEM_PROGRAM_ID];
  const data = new Uint8Array(12);
  data[0] = 2; // SystemProgram::Transfer

  const messageBytes = new Uint8Array(
    getCompiledTransactionMessageEncoder().encode({
      version: 'legacy',
      header: {
        numSignerAccounts: 1,
        numReadonlySignerAccounts: 0,
        numReadonlyNonSignerAccounts: 1,
      },
      // SAFETY: All fixture account strings are valid Base58 Solana addresses.
      staticAccounts: accounts.map((a) => a as Address),
      lifetimeToken: DUMMY_BLOCKHASH,
      instructions: [
        {
          programAddressIndex: 2,
          accountIndices: [0, 1],
          data,
        },
      ],
    }),
  );

  // SAFETY: Encoded `messageBytes` and null signature map match `@solana/kit` test fixture encoding.
  const txBytes = new Uint8Array(
    getTransactionEncoder().encode({
      messageBytes: messageBytes as never,
      signatures: { [SIGNER as Address]: null as SignatureBytes | null },
    }),
  );

  return bytesToBase64(txBytes);
}

describe('signingEnclave security invariants', () => {
  let fakeNow = 1_700_000_000_000;
  let lockCount = 0;
  let unlockCount = 0;
  let signCount = 0;

  beforeEach(() => {
    fakeNow = 1_700_000_000_000;
    lockCount = 0;
    unlockCount = 0;
    signCount = 0;

    setSigningEnclaveDepsForTests({
      now: () => fakeNow,
      resolveAlts: async () => ({
        staticAccounts: [SIGNER, RECIPIENT, SYSTEM_PROGRAM_ID],
        writableLookupAccounts: [],
        readonlyLookupAccounts: [],
        allAccounts: [SIGNER, RECIPIENT, SYSTEM_PROGRAM_ID],
      }),
      simulate: async () => ({
        success: true,
        solChange: -0.1,
        estimatedFeeSol: 0.000005,
        logSummary: [],
        tokenDeltas: [],
        innerInstructions: [],
      }),
      getBiometricPin: async () => '123456',
      isExternalSignerMode: () => false,
      isVaultLocked: () => true,
      unlockVault: async () => {
        unlockCount += 1;

        return true;
      },
      lockVault: () => {
        lockCount += 1;
      },
      signTx: async (txBase64, signerAddress) => {
        signCount += 1;

        return {
          signedTransactionBase64: txBase64,
          signature: '5FakeSig111111111111111111111111111111111111',
          signerAddress,
        };
      },
      sendTx: async () => '5FakeSig111111111111111111111111111111111111',
    });
  });

  afterEach(() => {
    setSigningEnclaveDepsForTests(null);
  });

  it('executes approved tx with fresh biometric proof and re-locks ephemeral vault', async () => {
    const summary = await signingEnclave.prepareAssistantApproval(makeTransferTxBase64(), SIGNER);

    expect(summary.simulationSuccess).toBe(true);
    expect(summary.txDigestHex).toHaveLength(64);

    const result = await signingEnclave.executeApprovedEnvelope({
      approvalId: summary.approvalId,
      expectedDigestHex: summary.txDigestHex,
    });

    expect(result.signature).toBe('5FakeSig111111111111111111111111111111111111');
    expect(unlockCount).toBe(1);
    expect(signCount).toBe(1);
    expect(lockCount).toBe(1);

    // Anti-replay: second attempt with same approvalId must fail
    await expect(
      signingEnclave.executeApprovedEnvelope({
        approvalId: summary.approvalId,
        expectedDigestHex: summary.txDigestHex,
      }),
    ).rejects.toMatchObject({ code: 'no_pending_envelope' });
  });

  it('rejects TOCTOU digest mismatch without ever unlocking or signing', async () => {
    const summary = await signingEnclave.prepareAssistantApproval(makeTransferTxBase64(), SIGNER);
    const tamperedDigest = '0'.repeat(64);

    await expect(
      signingEnclave.executeApprovedEnvelope({
        approvalId: summary.approvalId,
        expectedDigestHex: tamperedDigest,
      }),
    ).rejects.toMatchObject({ code: 'digest_mismatch' });

    expect(unlockCount).toBe(0);
    expect(signCount).toBe(0);
  });

  it('rejects expired (>60s TTL) approval envelopes', async () => {
    const summary = await signingEnclave.prepareAssistantApproval(makeTransferTxBase64(), SIGNER);
    fakeNow += 61_000;

    await expect(
      signingEnclave.executeApprovedEnvelope({
        approvalId: summary.approvalId,
        expectedDigestHex: summary.txDigestHex,
      }),
    ).rejects.toMatchObject({ code: 'envelope_expired' });

    expect(unlockCount).toBe(0);
    expect(signCount).toBe(0);
  });

  it('re-locks ephemeral vault even if RPC broadcast fails', async () => {
    setSigningEnclaveDepsForTests({
      now: () => fakeNow,
      resolveAlts: async () => ({
        staticAccounts: [SIGNER, RECIPIENT, SYSTEM_PROGRAM_ID],
        writableLookupAccounts: [],
        readonlyLookupAccounts: [],
        allAccounts: [SIGNER, RECIPIENT, SYSTEM_PROGRAM_ID],
      }),
      simulate: async () => ({
        success: true,
        solChange: -0.1,
        estimatedFeeSol: 0.000005,
        logSummary: [],
        tokenDeltas: [],
        innerInstructions: [],
      }),
      getBiometricPin: async () => '123456',
      isExternalSignerMode: () => false,
      isVaultLocked: () => true,
      unlockVault: async () => {
        unlockCount += 1;

        return true;
      },
      lockVault: () => {
        lockCount += 1;
      },
      signTx: async (txBase64, signerAddress) => ({
        signedTransactionBase64: txBase64,
        signature: 'sig',
        signerAddress,
      }),
      sendTx: async () => {
        throw new Error('RPC timeout');
      },
    });

    const summary = await signingEnclave.prepareAssistantApproval(makeTransferTxBase64(), SIGNER);

    await expect(
      signingEnclave.executeApprovedEnvelope({
        approvalId: summary.approvalId,
        expectedDigestHex: summary.txDigestHex,
      }),
    ).rejects.toBeInstanceOf(SigningEnclaveError);

    expect(lockCount).toBe(1);
  });

  it('aborts cleanly if user cancels biometric prompt', async () => {
    setSigningEnclaveDepsForTests({
      now: () => fakeNow,
      resolveAlts: async () => ({
        staticAccounts: [SIGNER, RECIPIENT, SYSTEM_PROGRAM_ID],
        writableLookupAccounts: [],
        readonlyLookupAccounts: [],
        allAccounts: [SIGNER, RECIPIENT, SYSTEM_PROGRAM_ID],
      }),
      simulate: async () => ({
        success: true,
        solChange: -0.1,
        estimatedFeeSol: 0.000005,
        logSummary: [],
        tokenDeltas: [],
        innerInstructions: [],
      }),
      getBiometricPin: async () => null,
      isExternalSignerMode: () => false,
      isVaultLocked: () => true,
      unlockVault: async () => {
        unlockCount += 1;

        return true;
      },
      lockVault: () => {
        lockCount += 1;
      },
    });

    const summary = await signingEnclave.prepareAssistantApproval(makeTransferTxBase64(), SIGNER);

    await expect(
      signingEnclave.executeApprovedEnvelope({
        approvalId: summary.approvalId,
        expectedDigestHex: summary.txDigestHex,
      }),
    ).rejects.toMatchObject({ code: 'biometric_cancelled' });

    expect(unlockCount).toBe(0);
    expect(signCount).toBe(0);
    expect(constantTimeEqualHex('abcd', 'abcd')).toBe(true);
    expect(constantTimeEqualHex('abcd', 'abce')).toBe(false);
  });

  it('routes approved transactions to Seed Vault in external Seeker mode while preserving firewall and digest checks', async () => {
    setSigningEnclaveDepsForTests({
      now: () => fakeNow,
      resolveAlts: async () => ({
        staticAccounts: [SIGNER, RECIPIENT, SYSTEM_PROGRAM_ID],
        writableLookupAccounts: [],
        readonlyLookupAccounts: [],
        allAccounts: [SIGNER, RECIPIENT, SYSTEM_PROGRAM_ID],
      }),
      simulate: async () => ({
        success: true,
        solChange: -0.1,
        estimatedFeeSol: 0.000005,
        logSummary: [],
        tokenDeltas: [],
        innerInstructions: [],
      }),
      getBiometricPin: async () => {
        throw new Error('Local vault biometric PIN must not be prompted in Seeker mode.');
      },
      isExternalSignerMode: () => true,
      isVaultLocked: () => true,
      unlockVault: async () => {
        unlockCount += 1;

        return false;
      },
      lockVault: () => {
        lockCount += 1;
      },
      signTx: async (txBase64, signerAddress) => {
        signCount += 1;

        return {
          signedTransactionBase64: txBase64,
          signature: 'SeekerTxSigBase58',
          signerAddress,
        };
      },
      sendTx: async () => 'SeekerBroadcastSig58',
    });

    const summary = await signingEnclave.prepareAssistantApproval(makeTransferTxBase64(), SIGNER);

    const result = await signingEnclave.executeApprovedEnvelope({
      approvalId: summary.approvalId,
      expectedDigestHex: summary.txDigestHex,
    });

    expect(result.signature).toBe('SeekerBroadcastSig58');
    expect(result.signerAddress).toBe(SIGNER);
    expect(unlockCount).toBe(0);
    expect(lockCount).toBe(0);
    expect(signCount).toBe(1);
  });
});
