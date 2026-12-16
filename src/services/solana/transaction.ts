import { getCompiledTransactionMessageDecoder, getTransactionDecoder, getTransactionEncoder } from '@solana/kit';
import type { SignatureBytes, Transaction } from '@solana/kit';

import { seekerConnectService } from '@/services/seeker';
import { signMessage } from '@/services/wallet/signingService';
import { walletAccountService } from '@/services/wallet/walletAccountService';

import { base64ToBytes, bytesToBase64, bytesToBase58 } from './codec';

/**
 * Transaction decoding / signing boundary.
 *
 * A Solana transaction is signed over its compiled *message bytes*, so the
 * only correct signing primitive is a detached Ed25519 signature of
 * `transaction.messageBytes`. We never sign the whole envelope, and we refuse
 * to sign if the wallet address is not a required signer of the transaction.
 */

export type TransactionSigningErrorCode = 'malformed_transaction' | 'not_a_signer';

export class TransactionSigningError extends Error {
  readonly code: TransactionSigningErrorCode;

  constructor(code: TransactionSigningErrorCode, message: string) {
    super(message);
    this.name = 'TransactionSigningError';
    this.code = code;
  }
}

export type SignedTransactionResult = {
  signedTransactionBase64: string;
  signature: string;
  signerAddress: string;
};

type SignaturesMap = Record<string, SignatureBytes | null>;

function signaturesOf(tx: Transaction): SignaturesMap {
  // SAFETY: the runtime keys of the signatures map are Base58 address strings.
  return tx.signatures as SignaturesMap;
}

function decode(transactionBase64: string): Transaction {
  try {
    return getTransactionDecoder().decode(base64ToBytes(transactionBase64));
  } catch {
    throw new TransactionSigningError('malformed_transaction', 'The transaction could not be decoded.');
  }
}

/** Addresses that must sign the transaction (the fee payer is always first). */
export function getRequiredSignerAddresses(transactionBase64: string): string[] {
  return Object.keys(signaturesOf(decode(transactionBase64)));
}

/** Static account addresses referenced by the transaction message. */
export function getStaticAccountKeys(transactionBase64: string): string[] {
  const tx = decode(transactionBase64);
  const message = getCompiledTransactionMessageDecoder().decode(tx.messageBytes);

  return [...message.staticAccounts];
}

/** Whether a transaction already carries a signature for the given address. */
export function isSignedBy(transactionBase64: string, address: string): boolean {
  return signaturesOf(decode(transactionBase64))[address] != null;
}

/**
 * Signs the transaction's message bytes with the wallet's primary key and
 * returns the re-serialized transaction as Base64.
 *
 * Rejects (never blind-signs) when `signerAddress` is not among the required
 * signers of the transaction.
 */
export async function signSerializedTransaction(
  transactionBase64: string,
  signerAddress: string,
): Promise<SignedTransactionResult> {
  const tx = decode(transactionBase64);
  const requiredSigners = signaturesOf(tx);

  if (!(signerAddress in requiredSigners)) {
    throw new TransactionSigningError('not_a_signer', 'This wallet is not a required signer for the transaction.');
  }

  if (walletAccountService.isSeekerConnectMode()) {
    return await seekerConnectService.signSerializedTx(transactionBase64, signerAddress);
  }

  const signed = await signMessage(Uint8Array.from(tx.messageBytes));

  // SAFETY: `signed.signature` is the exact 64-byte Ed25519 signature over
  // `tx.messageBytes`, which is the contract `SignatureBytes` encodes.
  const signatureBytes = signed.signature as SignatureBytes;
  const signatures = { ...requiredSigners, [signerAddress]: signatureBytes };
  // SAFETY: the runtime keys of the signatures map are Base58 address strings.
  const signedTransaction = { ...tx, signatures: signatures as Transaction['signatures'] };

  return {
    signedTransactionBase64: bytesToBase64(new Uint8Array(getTransactionEncoder().encode(signedTransaction))),
    signature: bytesToBase58(signed.signature),
    signerAddress,
  };
}
