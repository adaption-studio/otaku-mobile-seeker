import type { SwapToken } from '@/features/swap/domain/swapTypes';
import type { PriorityFeeOptions } from '@/services/solana/transfer';

export interface SendPayload {
  token: SwapToken;
  amount: number;
  recipientAddress: string;
  isPrivate: boolean;
}

/** Asset being transferred, in Solana terms. */
export type SendAsset =
  | { kind: 'sol' }
  | { kind: 'spl'; mint: string; decimals: number; tokenProgram?: string };

export type SendRequest = {
  to: string;
  /** Human-readable amount (e.g. 1.5 SOL, 12.5 USDC). */
  amount: number;
  asset: SendAsset;
  /** Optional compute-budget (priority fee) settings. */
  priorityFee?: PriorityFeeOptions;
};
