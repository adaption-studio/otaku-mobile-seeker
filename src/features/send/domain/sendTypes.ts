import type { SwapToken } from '@/features/swap/domain/swapTypes';

export interface SendPayload {
  token: SwapToken;
  amount: number;
  recipientAddress: string;
  isPrivate: boolean;
}
