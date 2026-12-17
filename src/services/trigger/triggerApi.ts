import { z } from 'zod';

import {
  dcaOrdersListCardSchema,
  dcaScheduleCardSchema,
  limitOrderCardSchema,
  limitOrdersListCardSchema,
  type OtakuCard,
} from '@/features/chat/domain/structuredOutputSchema';
import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { rpcClient } from '@/services/solana/rpcClient';
import {
  assistantTxProposalSchema,
  type AssistantTxProposal,
} from '@/services/tx-firewall/txFirewallTypes';
import { signAuthChallenge } from '@/services/wallet/signingService';

export type LimitOrdersListCard = Extract<OtakuCard, { type: 'limit_orders_list' }>;

export type DcaOrdersListCard = Extract<OtakuCard, { type: 'dca_orders_list' }>;

export type LimitOrderCard = Extract<OtakuCard, { type: 'limit_order' }>;

export type DcaScheduleCard = Extract<OtakuCard, { type: 'dca_schedule' }>;

const CANONICAL_DECIMALS = new Map<string, number>([
  ['So11111111111111111111111111111111111111112', 9],
  ['EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 6],
  ['Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', 6],
  ['JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', 6],
  ['DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', 5],
]);

const triggerSessionEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    connected: z.boolean(),
    vaultPubkey: z.string().nullable(),
  }),
});

const triggerChallengeEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    type: z.literal('message'),
    challenge: z.string().min(10),
  }),
});

const preparePriceOrderEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    depositRequestId: z.string().min(1),
    transactionBase64: z.string().min(32),
    receiverAddress: z.string().min(32),
    expiresAtMs: z.number(),
  }),
  proposal: assistantTxProposalSchema,
  card: limitOrderCardSchema,
});

const prepareDcaOrderEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    depositRequestId: z.string().min(1),
    transactionBase64: z.string().min(32),
    receiverAddress: z.string().min(32),
  }),
  proposal: assistantTxProposalSchema,
  card: dcaScheduleCardSchema,
});

const confirmCreatedOrderEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    id: z.string().min(1),
    txSignature: z.string().min(32),
  }),
});

const listPriceOrdersEnvelopeSchema = z.object({
  success: z.literal(true),
  card: limitOrdersListCardSchema,
});

const listDcaOrdersEnvelopeSchema = z.object({
  success: z.literal(true),
  card: dcaOrdersListCardSchema,
});

const prepareCancelEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    orderId: z.string().min(1),
    cancelRequestId: z.string().min(1),
    transactionBase64: z.string().min(32),
    roundsRemaining: z.number().optional(),
    refundAmount: z.string().optional(),
  }),
  proposal: assistantTxProposalSchema,
});

const confirmCancelEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    id: z.string().min(1),
    txSignature: z.string().min(32),
  }),
});

function decimalToBaseUnits(amountStr: string, decimals: number): string {
  const clean = amountStr.trim();

  if (!/^\d+(?:\.\d+)?$/u.test(clean)) {
    throw new Error('Amount must be a valid positive decimal number.');
  }

  const [wholePart = '0', fracPart = ''] = clean.split('.');
  const paddedFrac = fracPart.slice(0, decimals).padEnd(decimals, '0');
  const combined = `${wholePart}${paddedFrac}`.replace(/^0+/u, '');

  if (combined.length === 0) {
    throw new Error('Amount must be greater than zero.');
  }

  return BigInt(combined).toString();
}

async function resolveMintDecimals(mint: string): Promise<number> {
  const canonical = CANONICAL_DECIMALS.get(mint.trim());

  if (canonical !== undefined) {
    return canonical;
  }

  const onChainDecimals = await rpcClient.getTokenDecimals(mint.trim());

  if (onChainDecimals === null) {
    throw new Error('Unable to resolve SPL token decimals for Trigger order.');
  }

  return onChainDecimals;
}

export async function getTriggerSessionStatus(): Promise<{
  readonly connected: boolean;
  readonly vaultPubkey: string | null;
}> {
  return await apiClient.request({
    method: 'GET',
    path: Endpoints.trigger.session,
    parse: (rawBody) => triggerSessionEnvelopeSchema.parse(JSON.parse(rawBody)).data,
  });
}

/**
 * Ensures the authenticated wallet has an active encrypted Jupiter Trigger V2 session.
 * If disconnected, fetches the challenge from the backend, signs it locally with the
 * device keystore or Seeker wallet, and registers the verified session on-backend.
 */
export async function ensureTriggerSession(): Promise<{
  readonly connected: boolean;
  readonly vaultPubkey: string | null;
}> {
  const current = await getTriggerSessionStatus();

  if (current.connected) {
    return current;
  }

  const challenge = await apiClient.request({
    method: 'POST',
    path: Endpoints.trigger.authChallenge,
    body: {},
    retry: false,
    parse: (rawBody) => triggerChallengeEnvelopeSchema.parse(JSON.parse(rawBody)).data.challenge,
  });

  const signature = await signAuthChallenge(challenge);

  return await apiClient.request({
    method: 'POST',
    path: Endpoints.trigger.authVerify,
    body: { signature },
    retry: false,
    parse: (rawBody) => triggerSessionEnvelopeSchema.parse(JSON.parse(rawBody)).data,
  });
}

export async function prepareTriggerLimitOrder(input: {
  readonly orderKind: 'single' | 'oco' | 'otoco';
  readonly inputMint: string;
  readonly outputMint: string;
  readonly amountUi: string;
  readonly inputSymbol?: string;
  readonly outputSymbol?: string;
  readonly triggerMint?: string;
  readonly triggerCondition?: 'above' | 'below';
  readonly triggerPriceUsd?: number;
  readonly trailingBps?: number;
  readonly tpPriceUsd?: number;
  readonly slPriceUsd?: number;
  readonly slippageBps?: number;
  readonly expiresInDays?: number;
}): Promise<{
  readonly depositRequestId: string;
  readonly proposal: AssistantTxProposal;
  readonly card: LimitOrderCard;
}> {
  const decimals = await resolveMintDecimals(input.inputMint);
  const inputAmountBaseUnits = decimalToBaseUnits(input.amountUi, decimals);

  const isInputStable =
    input.inputMint === 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' ||
    input.inputMint === 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';

  const triggerMint = input.triggerMint ?? (isInputStable ? input.outputMint : input.inputMint);

  return await apiClient.request({
    method: 'POST',
    path: Endpoints.trigger.preparePriceOrder,
    retry: false,
    body: {
      orderKind: input.orderKind,
      inputMint: input.inputMint,
      outputMint: input.outputMint,
      inputAmountBaseUnits,
      inputAmountUi: input.amountUi.trim(),
      inputSymbol: input.inputSymbol,
      outputSymbol: input.outputSymbol,
      triggerMint,
      triggerCondition: input.triggerCondition ?? (isInputStable ? 'below' : 'above'),
      triggerPriceUsd: input.triggerPriceUsd,
      trailingBps: input.trailingBps,
      tpPriceUsd: input.tpPriceUsd,
      slPriceUsd: input.slPriceUsd,
      slippageBps: input.slippageBps,
      expiresInDays: input.expiresInDays ?? 7,
    },
    parse: (rawBody) => {
      const parsed = preparePriceOrderEnvelopeSchema.parse(JSON.parse(rawBody));

      return {
        depositRequestId: parsed.data.depositRequestId,
        proposal: parsed.proposal,
        card: parsed.card,
      };
    },
  });
}

export async function confirmTriggerLimitOrder(input: {
  readonly depositRequestId: string;
  readonly depositSignedTx: string;
}): Promise<{ readonly id: string; readonly txSignature: string }> {
  return await apiClient.request({
    method: 'POST',
    path: Endpoints.trigger.confirmPriceOrder,
    retry: false,
    body: input,
    parse: (rawBody) => confirmCreatedOrderEnvelopeSchema.parse(JSON.parse(rawBody)).data,
  });
}

export async function listTriggerLimitOrders(params?: {
  readonly state?: 'active' | 'past';
  readonly mint?: string;
  readonly limit?: number;
}): Promise<LimitOrdersListCard> {
  const query: Record<string, string | number> = {};

  if (params?.state !== undefined) {
    query.state = params.state;
  }

  if (params?.mint !== undefined) {
    query.mint = params.mint;
  }

  if (params?.limit !== undefined) {
    query.limit = params.limit;
  }

  return await apiClient.request({
    method: 'GET',
    path: Endpoints.trigger.priceOrders,
    query,
    parse: (rawBody) => listPriceOrdersEnvelopeSchema.parse(JSON.parse(rawBody)).card,
  });
}

export async function prepareTriggerCancelLimitOrder(orderId: string): Promise<{
  readonly orderId: string;
  readonly cancelRequestId: string;
  readonly proposal: AssistantTxProposal;
}> {
  return await apiClient.request({
    method: 'POST',
    path: Endpoints.trigger.cancelPriceOrder(orderId),
    body: {},
    retry: false,
    parse: (rawBody) => {
      const parsed = prepareCancelEnvelopeSchema.parse(JSON.parse(rawBody));

      return {
        orderId: parsed.data.orderId,
        cancelRequestId: parsed.data.cancelRequestId,
        proposal: parsed.proposal,
      };
    },
  });
}

export async function confirmTriggerCancelLimitOrder(input: {
  readonly orderId: string;
  readonly cancelRequestId: string;
  readonly signedTransaction: string;
}): Promise<{ readonly id: string; readonly txSignature: string }> {
  return await apiClient.request({
    method: 'POST',
    path: Endpoints.trigger.confirmCancelPriceOrder(input.orderId),
    retry: false,
    body: {
      cancelRequestId: input.cancelRequestId,
      signedTransaction: input.signedTransaction,
    },
    parse: (rawBody) => confirmCancelEnvelopeSchema.parse(JSON.parse(rawBody)).data,
  });
}

export async function prepareTriggerDcaOrder(input: {
  readonly inputMint: string;
  readonly outputMint: string;
  readonly totalAmountUi: string;
  readonly inputSymbol?: string;
  readonly outputSymbol?: string;
  readonly orderCount: number;
  readonly intervalSeconds: number;
  readonly dcaMode?: 'time_based' | 'price_conditional';
  readonly minPriceUsd?: number;
  readonly maxPriceUsd?: number;
}): Promise<{
  readonly depositRequestId: string;
  readonly proposal: AssistantTxProposal;
  readonly card: DcaScheduleCard;
}> {
  const decimals = await resolveMintDecimals(input.inputMint);
  const inputAmountBaseUnits = decimalToBaseUnits(input.totalAmountUi, decimals);

  return await apiClient.request({
    method: 'POST',
    path: Endpoints.trigger.prepareDcaOrder,
    retry: false,
    body: {
      inputMint: input.inputMint,
      outputMint: input.outputMint,
      inputAmountBaseUnits,
      inputAmountUi: input.totalAmountUi.trim(),
      inputSymbol: input.inputSymbol,
      outputSymbol: input.outputSymbol,
      orderCount: Math.max(2, Math.trunc(input.orderCount)),
      intervalSeconds: Math.max(60, Math.trunc(input.intervalSeconds)),
      dcaMode: input.dcaMode ?? 'time_based',
      minPriceUsd: input.minPriceUsd,
      maxPriceUsd: input.maxPriceUsd,
      triggerMint: input.outputMint,
    },
    parse: (rawBody) => {
      const parsed = prepareDcaOrderEnvelopeSchema.parse(JSON.parse(rawBody));

      return {
        depositRequestId: parsed.data.depositRequestId,
        proposal: parsed.proposal,
        card: parsed.card,
      };
    },
  });
}

export async function confirmTriggerDcaOrder(input: {
  readonly depositRequestId: string;
  readonly depositSignedTx: string;
}): Promise<{ readonly id: string; readonly txSignature: string }> {
  return await apiClient.request({
    method: 'POST',
    path: Endpoints.trigger.confirmDcaOrder,
    retry: false,
    body: input,
    parse: (rawBody) => confirmCreatedOrderEnvelopeSchema.parse(JSON.parse(rawBody)).data,
  });
}

export async function listTriggerDcaOrders(params?: {
  readonly state?: 'active' | 'past';
  readonly mint?: string;
  readonly limit?: number;
}): Promise<DcaOrdersListCard> {
  const query: Record<string, string | number> = {};

  if (params?.state !== undefined) {
    query.state = params.state;
  }

  if (params?.mint !== undefined) {
    query.mint = params.mint;
  }

  if (params?.limit !== undefined) {
    query.limit = params.limit;
  }

  return await apiClient.request({
    method: 'GET',
    path: Endpoints.trigger.dcaOrders,
    query,
    parse: (rawBody) => listDcaOrdersEnvelopeSchema.parse(JSON.parse(rawBody)).card,
  });
}

export async function prepareTriggerCancelDcaOrder(orderId: string): Promise<{
  readonly orderId: string;
  readonly cancelRequestId: string;
  readonly proposal: AssistantTxProposal;
}> {
  return await apiClient.request({
    method: 'POST',
    path: Endpoints.trigger.cancelDcaOrder(orderId),
    body: {},
    retry: false,
    parse: (rawBody) => {
      const parsed = prepareCancelEnvelopeSchema.parse(JSON.parse(rawBody));

      return {
        orderId: parsed.data.orderId,
        cancelRequestId: parsed.data.cancelRequestId,
        proposal: parsed.proposal,
      };
    },
  });
}

export async function confirmTriggerCancelDcaOrder(input: {
  readonly orderId: string;
  readonly cancelRequestId: string;
  readonly signedTransaction: string;
}): Promise<{ readonly id: string; readonly txSignature: string }> {
  return await apiClient.request({
    method: 'POST',
    path: Endpoints.trigger.confirmCancelDcaOrder(input.orderId),
    retry: false,
    body: {
      cancelRequestId: input.cancelRequestId,
      signedTransaction: input.signedTransaction,
    },
    parse: (rawBody) => confirmCancelEnvelopeSchema.parse(JSON.parse(rawBody)).data,
  });
}

export type TriggerCustomBroadcaster = (signedTxBase64: string) => Promise<string>;

export function buildTriggerProposalBroadcaster(
  proposal: AssistantTxProposal | null | undefined,
): TriggerCustomBroadcaster | undefined {
  if (proposal === null || proposal === undefined) {
    return undefined;
  }

  const mode = proposal.submitMode;
  const meta = proposal.triggerMeta;

  switch (mode) {
    case 'jupiter_trigger_create_price':
      return async (signedTxBase64: string) => {
        if (!meta?.requestId) {
          throw new Error('Missing Jupiter Trigger deposit requestId.');
        }

        const confirmed = await confirmTriggerLimitOrder({
          depositRequestId: meta.requestId,
          depositSignedTx: signedTxBase64,
        });

        return confirmed.txSignature;
      };

    case 'jupiter_trigger_cancel_price':
      return async (signedTxBase64: string) => {
        if (!meta?.requestId || !meta?.orderId) {
          throw new Error('Missing Jupiter Trigger cancel metadata.');
        }

        const confirmed = await confirmTriggerCancelLimitOrder({
          orderId: meta.orderId,
          cancelRequestId: meta.requestId,
          signedTransaction: signedTxBase64,
        });

        return confirmed.txSignature;
      };

    case 'jupiter_trigger_create_dca':
      return async (signedTxBase64: string) => {
        if (!meta?.requestId) {
          throw new Error('Missing Jupiter Trigger DCA deposit requestId.');
        }

        const confirmed = await confirmTriggerDcaOrder({
          depositRequestId: meta.requestId,
          depositSignedTx: signedTxBase64,
        });

        return confirmed.txSignature;
      };

    case 'jupiter_trigger_cancel_dca':
      return async (signedTxBase64: string) => {
        if (!meta?.requestId || !meta?.orderId) {
          throw new Error('Missing Jupiter Trigger DCA cancel metadata.');
        }

        const confirmed = await confirmTriggerCancelDcaOrder({
          orderId: meta.orderId,
          cancelRequestId: meta.requestId,
          signedTransaction: signedTxBase64,
        });

        return confirmed.txSignature;
      };

    default:
      return undefined;
  }
}

export function resolveLimitTriggerPriceUsd(
  card: Pick<LimitOrderCard, 'orderKind' | 'triggerPriceUsd' | 'targetPriceLabel'>,
): number | undefined {
  if (card.orderKind === 'oco') {
    return undefined;
  }

  if (
    card.triggerPriceUsd !== null &&
    Number.isFinite(card.triggerPriceUsd) &&
    card.triggerPriceUsd > 0
  ) {
    return card.triggerPriceUsd;
  }

  if (card.orderKind === 'single') {
    const match = /\$(\d+(?:,\d{3})*(?:\.\d+)?)/u.exec(card.targetPriceLabel);

    if (match?.[1]) {
      const parsed = Number(match[1].replace(/,/gu, ''));

      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }

  return undefined;
}

export function getTriggerConfirmationNotice(proposal: AssistantTxProposal | null | undefined, sig: string): string | null {
  switch (proposal?.kind) {
    case 'limit_order_create':
      return `Limit order created on-chain! Tx: ${sig}`;
    case 'limit_order_cancel':
      return `Limit order cancelled & funds returned! Tx: ${sig}`;
    case 'dca_order_create':
      return `DCA schedule started on-chain! Tx: ${sig}`;
    case 'dca_order_cancel':
      return `DCA schedule cancelled & funds refunded! Tx: ${sig}`;
    default:
      return null;
  }
}
