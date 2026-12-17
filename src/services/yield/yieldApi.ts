import { z } from 'zod';

import { request as apiRequest } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { rpcClient } from '@/services/solana/rpcClient';
import {
  assistantTxProposalSchema,
  type AssistantTxProposal,
} from '@/services/tx-firewall/txFirewallTypes';

const yieldOpportunitySchema = z.object({
  id: z.string(),
  name: z.string(),
  providerId: z.string(),
  network: z.string(),
  mechanicsType: z.enum(['staking', 'restaking', 'lending', 'vault', 'liquid-staking', 'other']),
  apyPct: z.number(),
  rateType: z.string(),
  tvlUsd: z.number().nullable(),
  canEnter: z.boolean(),
  canExit: z.boolean(),
  requiresValidatorSelection: z.boolean(),
  cooldownSeconds: z.number().nullable(),
  logoUri: z.string().nullable(),
});

const yieldValidatorSchema = z.object({
  address: z.string(),
  name: z.string(),
  apyPct: z.number().nullable(),
  commissionPct: z.number().nullable(),
  tvlUsd: z.number().nullable(),
  preferred: z.boolean(),
});

const yieldPositionSchema = z.object({
  yieldId: z.string(),
  yieldName: z.string(),
  providerId: z.string(),
  balanceType: z.string(),
  amount: z.string(),
  amountUsd: z.number().nullable(),
  apyPct: z.number().nullable(),
  isEarning: z.boolean(),
  availableDate: z.string().nullable(),
  tokenSymbol: z.string(),
  tokenLogoUri: z.string().nullable(),
  validatorAddress: z.string().nullable(),
  validatorName: z.string().nullable(),
  pendingActions: z.array(
    z.object({
      intent: z.string(),
      type: z.string(),
      passthrough: z.string(),
      amount: z.string().nullable(),
    }),
  ),
});

const yieldTxStepSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  description: z.string().nullable(),
  type: z.string(),
  status: z.string(),
  stepIndex: z.number().int().min(0),
  unsignedTransactionBase64: z.string().min(32),
});

const yieldActionPreparedEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    actionId: z.string().min(1),
    actionType: z.string(),
    yieldId: z.string().min(1),
    address: z.string(),
    amount: z.string().nullable(),
    amountUsd: z.number().nullable(),
    transactions: z.array(yieldTxStepSchema).min(1),
  }),
});

const yieldOpportunitiesEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.array(yieldOpportunitySchema),
});

const yieldValidatorsEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.array(yieldValidatorSchema),
});

const yieldPositionsEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.array(yieldPositionSchema),
});

const submitHashEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    transactionId: z.string(),
    status: z.string(),
    hash: z.string(),
  }),
});

export type YieldOpportunityItem = z.infer<typeof yieldOpportunitySchema>;

export type YieldValidatorItem = z.infer<typeof yieldValidatorSchema>;

export type YieldPositionItem = z.infer<typeof yieldPositionSchema>;

function mapPreparedToProposals(
  kind: 'yield_enter' | 'yield_exit' | 'yield_manage',
  prepared: z.infer<typeof yieldActionPreparedEnvelopeSchema>['data'],
  fallbackLabel: string,
): AssistantTxProposal[] {
  const totalSteps = prepared.transactions.length;
  const proposals: AssistantTxProposal[] = [];

  for (let idx = 0; idx < totalSteps; idx += 1) {
    const step = prepared.transactions[idx];

    if (!step) continue;

    const prefix = totalSteps > 1 ? `[Step ${idx + 1}/${totalSteps}] ` : '';

    const proposal = assistantTxProposalSchema.parse({
      id: `prop_yield_${step.id}_${idx}`,
      kind,
      transactionBase64: step.unsignedTransactionBase64,
      advisoryTitle: `${prefix}${step.title || fallbackLabel}`.slice(0, 120),
      submitMode: 'yield_xyz_rpc',
      yieldMeta: {
        transactionId: step.id,
        actionId: prepared.actionId,
        yieldId: prepared.yieldId,
        stepIndex: idx,
        totalSteps,
      },
    });

    proposals.push(proposal);
  }

  return proposals;
}

export async function listSolanaYields(query?: {
  type?: string;
  token?: string;
  limit?: number;
}): Promise<YieldOpportunityItem[]> {
  const q: Record<string, string | number | boolean> = {};

  if (query?.type) q.type = query.type;

  if (query?.token) q.token = query.token;

  if (query?.limit !== undefined) q.limit = query.limit;

  const res = await apiRequest({
    path: Endpoints.yield.opportunities,
    query: q,
    parse: (body) => yieldOpportunitiesEnvelopeSchema.parse(JSON.parse(body)),
  });

  return res.data;
}

export async function listYieldValidators(
  yieldId: string,
  limit = 15,
): Promise<YieldValidatorItem[]> {
  const res = await apiRequest({
    path: Endpoints.yield.validators(yieldId),
    query: { limit },
    parse: (body) => yieldValidatorsEnvelopeSchema.parse(JSON.parse(body)),
  });

  return res.data;
}

export async function getMyYieldPositions(yieldId?: string): Promise<YieldPositionItem[]> {
  const res = await apiRequest({
    path: Endpoints.yield.positions,
    query: yieldId ? { yieldId } : undefined,
    parse: (body) => yieldPositionsEnvelopeSchema.parse(JSON.parse(body)),
  });

  return res.data;
}

type EnterYieldRequestBody = {
  yieldId: string;
  amount: string;
  validatorAddress?: string;
};

type ExitYieldRequestBody = {
  yieldId: string;
  amount?: string;
  validatorAddress?: string;
  useInstantExecution?: boolean;
};

type ManageYieldRequestBody = {
  yieldId: string;
  action: string;
  passthrough: string;
  amount?: string;
};

export async function prepareEnterYield(input: {
  yieldId: string;
  amount: string;
  validatorAddress?: string | null;
}): Promise<AssistantTxProposal[]> {
  const body: EnterYieldRequestBody = {
    yieldId: input.yieldId,
    amount: input.amount,
  };

  if (input.validatorAddress) {
    body.validatorAddress = input.validatorAddress;
  }

  const res = await apiRequest({
    method: 'POST',
    path: Endpoints.yield.enter,
    body,
    parse: (raw) => yieldActionPreparedEnvelopeSchema.parse(JSON.parse(raw)),
  });

  return mapPreparedToProposals('yield_enter', res.data, `Stake ${input.amount} (${input.yieldId})`);
}

export async function prepareExitYield(input: {
  yieldId: string;
  amount?: string | null;
  validatorAddress?: string | null;
  useInstantExecution?: boolean;
}): Promise<AssistantTxProposal[]> {
  const body: ExitYieldRequestBody = {
    yieldId: input.yieldId,
  };

  if (input.amount) {
    body.amount = input.amount;
  }

  if (input.validatorAddress) {
    body.validatorAddress = input.validatorAddress;
  }

  if (input.useInstantExecution) {
    body.useInstantExecution = true;
  }

  const res = await apiRequest({
    method: 'POST',
    path: Endpoints.yield.exit,
    body,
    parse: (raw) => yieldActionPreparedEnvelopeSchema.parse(JSON.parse(raw)),
  });

  return mapPreparedToProposals('yield_exit', res.data, `Unstake (${input.yieldId})`);
}

export async function prepareManageYield(input: {
  yieldId: string;
  action: string;
  passthrough: string;
  amount?: string | null;
}): Promise<AssistantTxProposal[]> {
  const body: ManageYieldRequestBody = {
    yieldId: input.yieldId,
    action: input.action,
    passthrough: input.passthrough,
  };

  if (input.amount) {
    body.amount = input.amount;
  }

  const res = await apiRequest({
    method: 'POST',
    path: Endpoints.yield.manage,
    body,
    parse: (raw) => yieldActionPreparedEnvelopeSchema.parse(JSON.parse(raw)),
  });

  return mapPreparedToProposals('yield_manage', res.data, `${input.action} (${input.yieldId})`);
}

export async function submitYieldTransactionHash(
  transactionId: string,
  hash: string,
): Promise<{ transactionId: string; status: string; hash: string }> {
  const res = await apiRequest({
    method: 'PUT',
    path: Endpoints.yield.submitHash(transactionId),
    body: { hash },
    parse: (body) => submitHashEnvelopeSchema.parse(JSON.parse(body)),
  });

  return res.data;
}

export function buildYieldProposalBroadcaster(
  proposal: AssistantTxProposal,
): ((signedTxBase64: string) => Promise<string>) | undefined {
  if (proposal.submitMode !== 'yield_xyz_rpc') {
    return undefined;
  }

  return async (signedTxBase64: string): Promise<string> => {
    const signature = await rpcClient.sendTransaction(signedTxBase64);

    if (proposal.yieldMeta?.transactionId) {
      try {
        await submitYieldTransactionHash(proposal.yieldMeta.transactionId, signature);
      } catch (err: unknown) {
        // On-chain broadcast already succeeded; warn cleanly without discarding the signature.
        console.warn('[yieldApi] submitYieldTransactionHash tracking failed:', err);
      }
    }

    return signature;
  };
}

export function getYieldConfirmationNotice(
  proposal: AssistantTxProposal,
  signature: string,
): string | null {
  if (proposal.submitMode !== 'yield_xyz_rpc') {
    return null;
  }

  const shortSig = `${signature.slice(0, 6)}…${signature.slice(-6)}`;

  const stepNote =
    proposal.yieldMeta && proposal.yieldMeta.totalSteps > 1
      ? ` (Step ${proposal.yieldMeta.stepIndex + 1}/${proposal.yieldMeta.totalSteps})`
      : '';

  if (proposal.kind === 'yield_exit') {
    return `Unstake / withdraw transaction submitted${stepNote} (${shortSig}).`;
  }

  if (proposal.kind === 'yield_manage') {
    return `Yield lifecycle action submitted${stepNote} (${shortSig}).`;
  }

  return `Stake / yield deposit submitted${stepNote} (${shortSig}).`;
}
