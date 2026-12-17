import { z } from 'zod';

import { tokenCleanupCardSchema, type OtakuCard } from '@/features/chat/domain/structuredOutputSchema';
import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import {
  assistantTxProposalSchema,
  type AssistantTxProposal,
} from '@/services/tx-firewall/txFirewallTypes';

export type CleanupScanMode = 'all' | 'empty' | 'burnable';

export type CleanupPrepareMode = 'close_empty' | 'burn_and_close';

export type TokenCleanupCard = Extract<OtakuCard, { type: 'token_cleanup' }>;

const scanCleanupEnvelopeSchema = z.object({
  success: z.literal(true),
  emptyAccountCount: z.number(),
  burnableAccountCount: z.number(),
  totalReclaimableSol: z.number(),
  card: tokenCleanupCardSchema,
});

const prepareCleanupEnvelopeSchema = z.object({
  success: z.literal(true),
  mode: z.enum(['close_empty', 'burn_and_close']),
  totalAccounts: z.number(),
  totalEstimatedReclaimSol: z.number(),
  proposals: z.array(assistantTxProposalSchema),
  card: tokenCleanupCardSchema,
});

export async function scanCleanupAccounts(mode: CleanupScanMode = 'all'): Promise<{
  readonly emptyAccountCount: number;
  readonly burnableAccountCount: number;
  readonly totalReclaimableSol: number;
  readonly card: TokenCleanupCard;
}> {
  return await apiClient.request({
    method: 'GET',
    path: Endpoints.cleanup.accounts,
    query: { mode },
    parse: (rawBody) => {
      const parsed = scanCleanupEnvelopeSchema.parse(JSON.parse(rawBody));

      return {
        emptyAccountCount: parsed.emptyAccountCount,
        burnableAccountCount: parsed.burnableAccountCount,
        totalReclaimableSol: parsed.totalReclaimableSol,
        card: parsed.card,
      };
    },
  });
}

export async function prepareTokenCleanup(input: {
  readonly mode: CleanupPrepareMode;
  readonly tokenAccounts: readonly string[];
  readonly chunkSize?: number;
}): Promise<{
  readonly mode: CleanupPrepareMode;
  readonly totalAccounts: number;
  readonly totalEstimatedReclaimSol: number;
  readonly proposals: readonly AssistantTxProposal[];
  readonly card: TokenCleanupCard;
}> {
  return await apiClient.request({
    method: 'POST',
    path: Endpoints.cleanup.prepare,
    body: input,
    parse: (rawBody) => {
      const parsed = prepareCleanupEnvelopeSchema.parse(JSON.parse(rawBody));

      return {
        mode: parsed.mode,
        totalAccounts: parsed.totalAccounts,
        totalEstimatedReclaimSol: parsed.totalEstimatedReclaimSol,
        proposals: parsed.proposals,
        card: parsed.card,
      };
    },
  });
}
