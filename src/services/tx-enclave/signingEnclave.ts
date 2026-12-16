import { sha256 } from '@noble/hashes/sha2.js';
import { getTransactionDecoder } from '@solana/kit';

import { base64ToBytes } from '@/services/solana/codec';
import { rpcClient } from '@/services/solana/rpcClient';
import { previewTransaction, type TransactionPreview } from '@/services/solana/simulation';
import {
  getRequiredSignerAddresses,
  type SignedTransactionResult,
  signSerializedTransaction,
} from '@/services/solana/transaction';
import {
  AltResolutionError,
  type ResolvedAccountKeys,
  resolveTransactionAccountKeys,
} from '@/services/tx-firewall/altResolver';
import { auditTransactionInstructions } from '@/services/tx-firewall/instructionFirewall';
import type {
  DecodedTransactionSummary,
  FirewallFinding,
  PendingApprovalEnvelope,
} from '@/services/tx-firewall/txFirewallTypes';
import { SecureKeychain } from '@/services/vault/secureKeychain';
import { vaultService } from '@/services/vault';
import { walletAccountService } from '@/services/wallet/walletAccountService';

const ENVELOPE_TTL_MS = 60_000;

export type EnclaveErrorCode =
  | 'firewall_blocked'
  | 'no_pending_envelope'
  | 'envelope_expired'
  | 'digest_mismatch'
  | 'biometric_cancelled'
  | 'invalid_pin'
  | 'not_a_signer'
  | 'malformed_transaction'
  | 'broadcast_failed';

export class SigningEnclaveError extends Error {
  readonly code: EnclaveErrorCode;
  readonly findings: readonly FirewallFinding[];

  constructor(
    code: EnclaveErrorCode,
    message: string,
    findings: readonly FirewallFinding[] = [],
  ) {
    super(message);
    this.name = 'SigningEnclaveError';
    this.code = code;
    this.findings = findings;
  }
}

export type EnclaveDeps = {
  now: () => number;
  resolveAlts: (txBase64: string) => Promise<ResolvedAccountKeys>;
  simulate: (
    txBase64: string,
    userAddress: string,
    resolvedAccountKeys: readonly string[],
  ) => Promise<TransactionPreview>;
  getBiometricPin: (promptTitle: string) => Promise<string | null>;
  isExternalSignerMode: () => boolean;
  isVaultLocked: () => boolean;
  unlockVault: (pin: string) => Promise<boolean>;
  lockVault: () => void;
  signTx: (txBase64: string, signerAddress: string) => Promise<SignedTransactionResult>;
  sendTx: (signedTxBase64: string) => Promise<string>;
};

const defaultDeps: EnclaveDeps = {
  now: () => Date.now(),
  resolveAlts: (txBase64) => resolveTransactionAccountKeys(txBase64),
  simulate: (txBase64, userAddress, resolvedKeys) =>
    previewTransaction(txBase64, userAddress, resolvedKeys),
  getBiometricPin: (promptTitle) => SecureKeychain.getBiometricSecret(promptTitle),
  isExternalSignerMode: () => walletAccountService.isSeekerConnectMode(),
  isVaultLocked: () => vaultService.isLocked(),
  unlockVault: (pin) => vaultService.unlock(pin),
  lockVault: () => vaultService.lock(),
  signTx: (txBase64, signerAddress) => signSerializedTransaction(txBase64, signerAddress),
  sendTx: (signedTxBase64) => rpcClient.sendTransaction(signedTxBase64),
};

let activeDeps: EnclaveDeps = defaultDeps;

let pendingEnvelope: PendingApprovalEnvelope | null = null;

export function setSigningEnclaveDepsForTests(override: Partial<EnclaveDeps> | null): void {
  activeDeps = override === null ? defaultDeps : { ...defaultDeps, ...override };
  pendingEnvelope = null;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';

  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }

  return out;
}

function randomApprovalId(): string {
  const bytes = new Uint8Array(16);

  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    throw new SigningEnclaveError(
      'malformed_transaction',
      'Cryptographic CSPRNG unavailable for approval nonce generation.',
    );
  }

  return bytesToHex(bytes);
}

/** Constant-time hex string comparison to prevent timing side-channels on digest verification. */
export function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) {
    return false;
  }

  let diff = 0;

  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return diff === 0;
}

export function formatShortDigest(hex: string): string {
  if (hex.length <= 12) {
    return hex.toUpperCase();
  }

  return `${hex.slice(0, 6).toUpperCase()}…${hex.slice(-6).toUpperCase()}`;
}

export type ExecuteApprovalParams = {
  readonly approvalId: string;
  readonly expectedDigestHex: string;
  /** Optional manual PIN fallback when hardware biometric is unavailable. */
  readonly pinOverride?: string;
  /** Optional domain submission transport (e.g. Jupiter Studio /dbc-pool/submit) instead of raw RPC. */
  readonly customBroadcaster?: (signedTxBase64: string) => Promise<string>;
};

export type ExecuteApprovalResult = {
  readonly signature: string;
  readonly signerAddress: string;
  readonly txDigestHex: string;
};

async function signAndBroadcastEnvelope(
  envelope: PendingApprovalEnvelope,
  customBroadcaster?: (signedTxBase64: string) => Promise<string>,
): Promise<ExecuteApprovalResult> {
  const signed = await activeDeps.signTx(
    envelope.transactionBase64,
    envelope.signerAddress,
  );

  let signature: string;

  try {
    signature =
      customBroadcaster !== undefined
        ? await customBroadcaster(signed.signedTransactionBase64)
        : await activeDeps.sendTx(signed.signedTransactionBase64);
  } catch (cause) {
    throw new SigningEnclaveError(
      'broadcast_failed',
      cause instanceof Error ? cause.message : 'Failed to broadcast signed transaction.',
    );
  }

  return {
    signature,
    signerAddress: signed.signerAddress,
    txDigestHex: envelope.txDigestHex,
  };
}

export const signingEnclave = {
  /** Clears any pending unapproved envelope immediately (e.g. when user dismisses the sheet). */
  clearPending(): void {
    if (pendingEnvelope !== null) {
      pendingEnvelope.messageBytes.fill(0);
      pendingEnvelope = null;
    }
  },

  /**
   * Zone 2 -> Zone 3 handoff:
   * 1. Decodes transaction & verifies wallet is a required signer.
   * 2. Resolves all v0 ALTs (fail-closed).
   * 3. Runs pre-simulation Static Instruction Firewall.
   * 4. Simulates on Solana RPC (SOL + SPL + Token-2022 + TransferChecked).
   * 5. Runs post-simulation Firewall on inner CPI instructions.
   * 6. Binds exact `messageBytes` to SHA-256 digest in a single-slot 60s TTL envelope.
   */
  async prepareAssistantApproval(
    transactionBase64: string,
    signerAddress: string,
  ): Promise<DecodedTransactionSummary> {
    this.clearPending();

    let messageBytes: Uint8Array;

    try {
      const requiredSigners = getRequiredSignerAddresses(transactionBase64);

      if (!requiredSigners.includes(signerAddress)) {
        throw new SigningEnclaveError(
          'not_a_signer',
          'Your wallet is not a required signer for this transaction.',
        );
      }

      const tx = getTransactionDecoder().decode(base64ToBytes(transactionBase64));

      messageBytes = Uint8Array.from(tx.messageBytes);
    } catch (cause) {
      if (cause instanceof SigningEnclaveError) {
        throw cause;
      }

      throw new SigningEnclaveError(
        'malformed_transaction',
        'Transaction bytes could not be decoded.',
      );
    }

    let resolvedKeys: ResolvedAccountKeys;

    try {
      resolvedKeys = await activeDeps.resolveAlts(transactionBase64);
    } catch (cause) {
      const msg =
        cause instanceof AltResolutionError
          ? cause.message
          : 'Failed to resolve v0 Address Lookup Tables.';

      throw new SigningEnclaveError('firewall_blocked', msg, [
        { code: 'unresolved_alt', severity: 'block', message: msg },
      ]);
    }

    const preAudit = auditTransactionInstructions({
      transactionBase64,
      resolvedAccountKeys: resolvedKeys.allAccounts,
      signerAddress,
    });

    if (!preAudit.allowed) {
      throw new SigningEnclaveError(
        'firewall_blocked',
        preAudit.findings[0]?.message ?? 'Transaction blocked by security firewall.',
        preAudit.findings,
      );
    }

    const simulation = await activeDeps.simulate(
      transactionBase64,
      signerAddress,
      resolvedKeys.allAccounts,
    );

    const postAudit = auditTransactionInstructions({
      transactionBase64,
      resolvedAccountKeys: resolvedKeys.allAccounts,
      signerAddress,
      innerInstructions: simulation.innerInstructions ?? [],
    });

    if (!postAudit.allowed) {
      throw new SigningEnclaveError(
        'firewall_blocked',
        postAudit.findings[0]?.message ?? 'Simulated inner instruction blocked by security firewall.',
        postAudit.findings,
      );
    }

    const txDigestHex = bytesToHex(sha256(messageBytes));
    const createdAtMs = activeDeps.now();
    const expiresAtMs = createdAtMs + ENVELOPE_TTL_MS;
    const approvalId = randomApprovalId();

    const summary: DecodedTransactionSummary = {
      approvalId,
      txDigestHex,
      shortDigest: formatShortDigest(txDigestHex),
      signerAddress,
      programIds: postAudit.programIds,
      solChange: simulation.solChange,
      estimatedFeeSol: simulation.estimatedFeeSol,
      tokenDeltas: simulation.tokenDeltas,
      simulationSuccess: simulation.success,
      simulationError: simulation.error,
      createdAtMs,
      expiresAtMs,
    };

    pendingEnvelope = {
      approvalId,
      txDigestHex,
      transactionBase64,
      messageBytes,
      signerAddress,
      summary,
      createdAtMs,
      expiresAtMs,
    };

    return summary;
  },

  /**
   * Zone 3 hardware-gated execution:
   * - Single-use atomic consumption of the pending envelope
   * - Constant-time SHA-256 re-verification of `messageBytes` (anti-TOCTOU)
   * - Fresh per-transaction hardware BiometricProof (or PIN fallback) AT APPROVAL TIME ONLY
   * - Ephemeral unlock -> sign -> immediate private key zeroing & vault re-lock in `finally`
   */
  async executeApprovedEnvelope(params: ExecuteApprovalParams): Promise<ExecuteApprovalResult> {
    const envelope = pendingEnvelope;

    // Consume atomically before any async work so the envelope can never be replayed.
    pendingEnvelope = null;

    if (envelope === null || !constantTimeEqualHex(envelope.approvalId, params.approvalId)) {
      throw new SigningEnclaveError(
        'no_pending_envelope',
        'No matching pending transaction approval was found.',
      );
    }

    try {
      if (activeDeps.now() > envelope.expiresAtMs) {
        throw new SigningEnclaveError(
          'envelope_expired',
          'Transaction approval expired (60s limit). Please review again.',
        );
      }

      const recomputedDigestHex = bytesToHex(sha256(envelope.messageBytes));

      if (
        !constantTimeEqualHex(recomputedDigestHex, envelope.txDigestHex) ||
        !constantTimeEqualHex(recomputedDigestHex, params.expectedDigestHex)
      ) {
        throw new SigningEnclaveError(
          'digest_mismatch',
          'Transaction integrity check failed (payload digest mismatch).',
        );
      }

      if (activeDeps.isExternalSignerMode()) {
        return await signAndBroadcastEnvelope(envelope, params.customBroadcaster);
      }

      // Require fresh per-transaction hardware authorization right before signing.
      const pin =
        params.pinOverride !== undefined
          ? params.pinOverride
          : await activeDeps.getBiometricPin('Approve Otaku transaction');

      if (pin === null || pin.length === 0) {
        throw new SigningEnclaveError(
          'biometric_cancelled',
          'Biometric authorization was cancelled or unavailable.',
        );
      }

      const wasLockedBefore = activeDeps.isVaultLocked();
      let unlockedHere = false;

      try {
        const unlocked = await activeDeps.unlockVault(pin);

        if (!unlocked) {
          throw new SigningEnclaveError('invalid_pin', 'Invalid wallet PIN.');
        }

        unlockedHere = true;

        return await signAndBroadcastEnvelope(envelope, params.customBroadcaster);
      } finally {
        if (wasLockedBefore && unlockedHere) {
          activeDeps.lockVault();
        }
      }
    } finally {
      envelope.messageBytes.fill(0);
    }
  },
};
