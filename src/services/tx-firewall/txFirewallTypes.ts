import { z } from 'zod';

import type { TokenDelta } from '@/services/solana/simulation';

export const assistantTxProposalSchema = z.object({
  id: z.string().trim().min(1).max(128),
  kind: z.enum([
    'swap',
    'transfer',
    'perp_order',
    'predict_order',
    'token_launch',
    'token_cleanup',
    'transaction',
  ]),
  transactionBase64: z.string().trim().min(32).max(16_384),
  /** Advisory label only — NEVER displayed inside the hardware approval sheet. */
  advisoryTitle: z.string().trim().max(120).optional(),
  submitMode: z.enum(['rpc', 'jupiter_studio']).optional(),
  studioMeta: z
    .object({
      mint: z.string().trim().min(32).max(44),
      content: z.string().trim().max(500).optional(),
    })
    .optional(),
});

export type AssistantTxProposal = z.infer<typeof assistantTxProposalSchema>;

export type FirewallBlockCode =
  | 'malformed_transaction'
  | 'not_a_signer'
  | 'unresolved_alt'
  | 'blocked_assign'
  | 'blocked_durable_nonce'
  | 'blocked_set_authority'
  | 'blocked_delegate_approve'
  | 'blocked_close_account_external'
  | 'disallowed_program'
  | 'simulation_failed';

export type FirewallFinding = {
  readonly code: FirewallBlockCode;
  readonly severity: 'block';
  readonly message: string;
  readonly programId?: string;
};

export type FirewallVerdict =
  | { readonly allowed: true; readonly findings: readonly FirewallFinding[]; readonly programIds: readonly string[] }
  | { readonly allowed: false; readonly findings: readonly FirewallFinding[]; readonly programIds: readonly string[] };

export type DecodedTransactionSummary = {
  readonly approvalId: string;
  readonly txDigestHex: string;
  readonly shortDigest: string;
  readonly signerAddress: string;
  readonly programIds: readonly string[];
  readonly solChange: number;
  readonly estimatedFeeSol: number;
  readonly tokenDeltas: readonly TokenDelta[];
  readonly simulationSuccess: boolean;
  readonly simulationError?: string;
  readonly createdAtMs: number;
  readonly expiresAtMs: number;
};

export type PendingApprovalEnvelope = {
  readonly approvalId: string;
  readonly txDigestHex: string;
  readonly transactionBase64: string;
  readonly messageBytes: Uint8Array;
  readonly signerAddress: string;
  readonly summary: DecodedTransactionSummary;
  readonly createdAtMs: number;
  readonly expiresAtMs: number;
};
