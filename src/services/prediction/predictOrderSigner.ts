import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  blockhash,
  compileTransaction,
  createTransactionMessage,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from '@solana/kit';

import { base64ToBytes } from '@/services/solana/codec';
import { signMessage } from '@/services/wallet/signingService';

import type { PredictInstruction } from './predictionApi';

function toAccountRole(isSigner: boolean, isWritable: boolean): AccountRole {
  if (isSigner && isWritable) return AccountRole.WRITABLE_SIGNER;

  if (isSigner) return AccountRole.READONLY_SIGNER;

  if (isWritable) return AccountRole.WRITABLE;

  return AccountRole.READONLY;
}

/**
 * Assembles the Panta order instructions into a transaction message, signs its
 * compiled message bytes with the wallet's primary key, and returns the Base58
 * signature the backend submits (Panta broadcasts from the order id).
 */
export async function signPredictOrder(input: {
  payer: string;
  instructions: PredictInstruction[];
  recentBlockhash: string;
  lastValidBlockHeight?: number;
}): Promise<{ signature: string }> {
  const instructions = input.instructions.map((instruction) => ({
    programAddress: address(instruction.programId),
    accounts: instruction.accounts.map((account) => ({
      address: address(account.pubkey),
      role: toAccountRole(account.isSigner, account.isWritable),
    })),
    data: base64ToBytes(instruction.data),
  }));

  const feePayerMessage = setTransactionMessageFeePayer(address(input.payer), createTransactionMessage({ version: 0 }));
  const withInstructions = appendTransactionMessageInstructions(instructions, feePayerMessage);

  const withLifetime = setTransactionMessageLifetimeUsingBlockhash(
    { blockhash: blockhash(input.recentBlockhash), lastValidBlockHeight: BigInt(input.lastValidBlockHeight ?? 0) },
    withInstructions,
  );

  const transaction = compileTransaction(withLifetime);
  const signed = await signMessage(Uint8Array.from(transaction.messageBytes));

  return { signature: signed.signatureBase58 };
}
