import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

import type { Transaction, TransactionHistoryResponse } from '../domain/historyTypes';

interface HistoryEnvelope {
  success?: boolean;
  data?: Transaction[];
  count?: number;
  nextCursor?: string | null;
}

/**
 * Fetches enriched, paginated transaction history for the authenticated wallet.
 * Backend: `GET /api/v1/wallet/transactions?limit&before`.
 */
export async function fetchTransactionHistory(
  limit = 20,
  before?: string,
): Promise<TransactionHistoryResponse> {
  const envelope = await apiClient.request<HistoryEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.wallet.transactions,
    query: before === undefined ? { limit } : { limit, before },
    auth: true,
    parse: parseJsonBody<HistoryEnvelope>,
  });

  const data = envelope.data ?? [];

  return {
    success: true,
    data,
    count: envelope.count ?? data.length,
    nextCursor: envelope.nextCursor ?? null,
  };
}
