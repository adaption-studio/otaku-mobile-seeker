import { authenticate } from '@/services/auth/deviceAuth';
import { confirmTransaction, type TransactionConfirmation } from '@/services/solana/confirmation';
import { rpcClient } from '@/services/solana/rpcClient';
import { previewTransaction, type TransactionPreview } from '@/services/solana/simulation';
import { signSerializedTransaction } from '@/services/solana/transaction';
import {
  buildSolTransferTransaction,
  buildSplTransferTransaction,
  deriveAssociatedTokenAddress,
} from '@/services/solana/transfer';
import { walletAccountService } from '@/services/wallet/walletAccountService';

import type { SendAsset, SendRequest } from '../domain/sendTypes';

export type { SendAsset, SendRequest } from '../domain/sendTypes';

export type PreparedSend = {
  from: string;
  to: string;
  asset: SendAsset;
  transactionBase64: string;
  preview: TransactionPreview;
};

export type SendResult = {
  signature: string;
  confirmed: boolean;
  confirmation: TransactionConfirmation;
  preview: TransactionPreview;
};

const LAMPORTS_PER_SOL = 1_000_000_000n;

function toRawAmount(amount: number, decimals: number): bigint {
  return BigInt(Math.round(amount * Math.pow(10, decimals)));
}

/**
 * Send repository — Otaku's high-level transaction `prepare` / `submit` pipeline.
 *
 * `prepare` builds the transaction and returns a human-readable simulation;
 * `submit` enforces the biometric/PIN gate, signs the message bytes, broadcasts,
 * and waits for confirmation.
 */
export const sendRepository = {
  async prepare(request: SendRequest): Promise<PreparedSend> {
    if (!Number.isFinite(request.amount) || request.amount <= 0) {
      throw new Error('Enter an amount greater than zero.');
    }

    const from = walletAccountService.getRequiredActiveAddress();
    const lifetime = await rpcClient.getLatestBlockhash();

    const transactionBase64 =
      request.asset.kind === 'sol'
        ? buildSolTransferTransaction({
            from,
            to: request.to,
            lamports: toRawAmount(request.amount, 9),
            lifetime,
            priorityFee: request.priorityFee,
          })
        : await buildSplTransaction(request, from, lifetime);

    const preview = await previewTransaction(transactionBase64, from);

    return { from, to: request.to, asset: request.asset, transactionBase64, preview };
  },

  async submit(prepared: PreparedSend): Promise<SendResult> {
    if (!walletAccountService.isSeekerConnectMode()) {
      const gatePassed = await authenticate('Confirm to send');

      if (!gatePassed) {
        throw new Error('Authentication is required to send.');
      }
    }

    const signed = await signSerializedTransaction(prepared.transactionBase64, prepared.from);
    const signature = await rpcClient.sendTransaction(signed.signedTransactionBase64);
    const confirmation = await confirmTransaction(signature);

    return { signature, confirmed: confirmation.confirmed, confirmation, preview: prepared.preview };
  },
};

async function buildSplTransaction(
  request: SendRequest,
  from: string,
  lifetime: { blockhash: string; lastValidBlockHeight: number },
): Promise<string> {
  if (request.asset.kind !== 'spl') {
    throw new Error('Unsupported asset.');
  }

  const sourceAta = await deriveAssociatedTokenAddress(from, request.asset.mint, request.asset.tokenProgram);
  const destinationAta = await deriveAssociatedTokenAddress(request.to, request.asset.mint, request.asset.tokenProgram);
  const destinationAccount = await rpcClient.getAccountInfo(destinationAta);

  return buildSplTransferTransaction({
    from,
    to: request.to,
    mint: request.asset.mint,
    amountRaw: toRawAmount(request.amount, request.asset.decimals),
    lifetime,
    createDestinationAta: destinationAccount === null,
    sourceAta,
    destinationAta,
    tokenProgram: request.asset.tokenProgram,
    priorityFee: request.priorityFee,
  });
}

export { LAMPORTS_PER_SOL };
