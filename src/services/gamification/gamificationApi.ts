import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

/** Gamification contracts (mirror `GamificationController.ts`). */
export interface GamificationStats {
  totalPoints: number;
  totalTransactions: number;
  rank: number;
  tier: string;
  transactionBreakdown: Record<string, number>;
  lastUpdated: number;
}

export interface GamificationRank {
  rank: number;
  totalUsers: number;
}

export async function getGamificationStats(): Promise<GamificationStats> {
  return apiClient.request<GamificationStats, undefined>({
    method: 'GET',
    path: Endpoints.gamification.stats,
    auth: true,
    parse: parseJsonBody<GamificationStats>,
  });
}

export async function getGamificationRank(): Promise<GamificationRank> {
  const result = await apiClient.request<{ rank?: number; totalUsers?: number }, undefined>({
    method: 'GET',
    path: Endpoints.gamification.rank,
    auth: true,
    parse: parseJsonBody<{ rank?: number; totalUsers?: number }>,
  });

  return { rank: result.rank ?? 0, totalUsers: result.totalUsers ?? 0 };
}
