import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

/** Panta prediction market contracts (mirror `panta.schema.ts`). */
export type PredictSide = 'yes' | 'no';

export type PredictPhase = 'primary' | 'secondary' | 'resolved' | 'cancelled';

export interface PredictMarketDetail {
  marketId: string;
  category: string;
  title: string;
  description: string;
  images: string[];
  phase: PredictPhase;
  marketType: string;
  startTime: number | string;
  endTime: number | string;
  resolutionTime: number | string;
  region: string;
  resolved: boolean;
  status: string;
  volumeUsdc: string;
  yesPrice: string | null;
  noPrice: string | null;
  primaryYesPrice: string | null;
  primaryNoPrice: string | null;
  secondaryYesPrice: string | null;
  secondaryNoPrice: string | null;
  disclaimer?: string;
}

export interface PredictQuote {
  quoteId: string;
  marketId: string;
  side: PredictSide;
  amountUsdc: string;
  shares: string;
  avgPrice?: string;
  feeUsdc: string;
  expiresAt: string;
}

export interface PredictInstructionAccount {
  pubkey: string;
  isSigner: boolean;
  isWritable: boolean;
}

export interface PredictInstruction {
  programId: string;
  data: string;
  accounts: PredictInstructionAccount[];
}

export interface PredictOrder {
  orderId: string;
  quoteId: string;
  wallet: string;
  instructions: PredictInstruction[];
  recentBlockhash: string;
  lastValidBlockHeight?: number;
  expectedShares?: string;
  feeUsdc?: string;
}

export interface PredictPosition {
  marketId: string;
  category: string | null;
  side: PredictSide;
  shares: string;
  phase: PredictPhase;
  claimable: boolean;
  claimed: boolean;
  outcome: PredictSide | null;
}

interface MarketEnvelope {
  success?: boolean;
  data?: PredictMarketDetail;
}

interface QuoteEnvelope {
  success?: boolean;
  data?: PredictQuote;
}

interface OrderEnvelope {
  success?: boolean;
  data?: PredictOrder;
}

interface SubmitEnvelope {
  success?: boolean;
  data?: { orderId: string; status: string; signature: string };
}

interface PositionsEnvelope {
  success?: boolean;
  data?: { wallet: string; positions: PredictPosition[] };
}

export async function fetchPredictMarket(marketId: string): Promise<PredictMarketDetail> {
  const envelope = await apiClient.request<MarketEnvelope, undefined>({
    method: 'GET',
    path: `${Endpoints.prediction.markets}/${encodeURIComponent(marketId)}`,
    auth: true,
    parse: parseJsonBody<MarketEnvelope>,
  });

  if (envelope.data === undefined) {
    throw new Error('The prediction market response did not include data.');
  }

  return envelope.data;
}

export async function fetchPredictPositions(wallet: string): Promise<PredictPosition[]> {
  const envelope = await apiClient.request<PositionsEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.prediction.positions,
    query: { wallet },
    auth: true,
    parse: parseJsonBody<PositionsEnvelope>,
  });

  return envelope.data?.positions ?? [];
}

export async function quotePredictOrder(input: {
  wallet: string;
  marketId: string;
  side: PredictSide;
  amountUsdc: string;
}): Promise<PredictQuote> {
  const envelope = await apiClient.request<QuoteEnvelope, { wallet: string; marketId: string; side: PredictSide; amountUsdc: string }>({
    method: 'POST',
    path: Endpoints.prediction.quote,
    body: input,
    auth: true,
    retry: false,
    parse: parseJsonBody<QuoteEnvelope>,
  });

  if (envelope.data === undefined) {
    throw new Error('The prediction quote response did not include data.');
  }

  return envelope.data;
}

export async function buildPredictOrder(input: {
  wallet: string;
  quoteId: string;
  maxSlippageBps?: number;
}): Promise<PredictOrder> {
  const envelope = await apiClient.request<OrderEnvelope, { wallet: string; quoteId: string; maxSlippageBps: number }>({
    method: 'POST',
    path: Endpoints.prediction.build,
    body: { wallet: input.wallet, quoteId: input.quoteId, maxSlippageBps: input.maxSlippageBps ?? 100 },
    auth: true,
    retry: false,
    parse: parseJsonBody<OrderEnvelope>,
  });

  if (envelope.data === undefined) {
    throw new Error('The prediction build response did not include an order.');
  }

  return envelope.data;
}

export async function submitPredictOrder(input: {
  orderId: string;
  signature: string;
  wallet?: string;
}): Promise<{ orderId: string; signature: string }> {
  const envelope = await apiClient.request<SubmitEnvelope, { orderId: string; signature: string; wallet?: string }>({
    method: 'POST',
    path: Endpoints.prediction.submit,
    body: input,
    auth: true,
    retry: false,
    parse: parseJsonBody<SubmitEnvelope>,
  });

  if (envelope.data === undefined) {
    throw new Error('The prediction submit response did not include a result.');
  }

  return { orderId: envelope.data.orderId, signature: envelope.data.signature };
}
