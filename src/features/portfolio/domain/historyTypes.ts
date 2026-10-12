/**
 * Transaction history domain types — mirrors the backend contract from
 * `GET /api/v1/wallet/transactions` (see legacy `walletDto`).
 */
export interface TokenTransfer {
  mint: string;
  amount: number;
  symbol: string;
  direction: 'in' | 'out';
  icon?: string;
  from?: string;
  to?: string;
}

export interface Transaction {
  signature: string;
  timestamp: number;
  type: string;
  fee: number;
  tokenTransfers: TokenTransfer[];
  description?: string;
  source?: string;
  from?: TokenTransfer;
  to?: TokenTransfer;
  allFrom?: TokenTransfer[];
  allTo?: TokenTransfer[];
  transfers?: TokenTransfer[];
}

export interface TransactionHistoryResponse {
  success: true;
  data: Transaction[];
  count: number;
  nextCursor: string | null;
}
