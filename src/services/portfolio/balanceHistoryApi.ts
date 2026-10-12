import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

export interface BalanceHistoryPoint {
  timestamp: number;
  usdValue: number;
}

interface BalanceHistoryEnvelope {
  success?: boolean;
  data?: BalanceHistoryPoint[];
  solPrice?: number;
}

export interface BalanceHistory {
  points: BalanceHistoryPoint[];
  solPrice: number;
}

/**
 * Fetches the 7-day balance history series for the authenticated wallet.
 * Backend: `GET /api/v1/portfolio/balance-history`.
 */
export async function fetchBalanceHistory(): Promise<BalanceHistory> {
  const envelope = await apiClient.request<BalanceHistoryEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.portfolio.balanceHistory,
    auth: true,
    parse: parseJsonBody<BalanceHistoryEnvelope>,
  });

  return { points: envelope.data ?? [], solPrice: envelope.solPrice ?? 0 };
}
