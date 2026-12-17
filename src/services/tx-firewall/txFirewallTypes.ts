import { z } from 'zod';

import type { TokenDelta } from '@/services/solana/simulation';

export type FirewallJsonValue =
  | string
  | number
  | boolean
  | null
  | { readonly [key: string]: FirewallJsonValue }
  | readonly FirewallJsonValue[];

const firewallJsonValueSchema: z.ZodType<FirewallJsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(firewallJsonValueSchema),
    z.record(z.string(), firewallJsonValueSchema),
  ]),
);

const firewallJsonObjectSchema: z.ZodType<Record<string, FirewallJsonValue>> = z.record(
  z.string(),
  firewallJsonValueSchema,
);

export const assistantTxProposalSchema = z.object({
  id: z.string().trim().min(1).max(128),
  kind: z.enum([
    'swap',
    'transfer',
    'perp_order',
    'perp_close',
    'predict_order',
    'predict_close',
    'predict_claim',
    'token_launch',
    'token_cleanup',
    'studio_claim_fee',
    'limit_order_create',
    'limit_order_cancel',
    'dca_order_create',
    'dca_order_cancel',
    'yield_enter',
    'yield_exit',
    'yield_manage',
    'transaction',
  ]),
  transactionBase64: z.string().trim().min(32).max(16_384),
  /** Advisory label only — NEVER displayed inside the hardware approval sheet. */
  advisoryTitle: z.string().trim().max(120).optional(),
  submitMode: z
    .enum([
      'rpc',
      'jupiter_studio',
      'jupiter_prediction',
      'jupiter_trigger_create_price',
      'jupiter_trigger_cancel_price',
      'jupiter_trigger_create_dca',
      'jupiter_trigger_cancel_dca',
      'yield_xyz_rpc',
    ])
    .optional(),
  studioMeta: z
    .object({
      mint: z.string().trim().min(32).max(44),
      content: z.string().trim().max(500).optional(),
    })
    .optional(),
  predictionMeta: z
    .object({
      executionContext: firewallJsonObjectSchema,
    })
    .optional(),
  triggerMeta: z
    .object({
      requestId: z.string().trim().min(1).max(128),
      orderId: z.string().trim().min(1).max(128).optional(),
    })
    .optional(),
  yieldMeta: z
    .object({
      transactionId: z.string().trim().min(1).max(128),
      actionId: z.string().trim().min(1).max(128),
      yieldId: z.string().trim().min(1).max(128),
      stepIndex: z.number().int().min(0),
      totalSteps: z.number().int().min(1),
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
  | 'blocked_stake_withdraw_authority'
  | 'blocked_stake_withdraw_external'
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
