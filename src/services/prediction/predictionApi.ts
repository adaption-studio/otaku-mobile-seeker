import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';
import type { FirewallJsonValue } from '@/services/tx-firewall/txFirewallTypes';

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

export interface JupiterPredictPricingDto {
  buyYesPriceUsd?: number | null;
  sellYesPriceUsd?: number | null;
  buyNoPriceUsd?: number | null;
  sellNoPriceUsd?: number | null;
  volume?: number | null;
}

export interface JupiterPredictChildMarketDto {
  provider?: string;
  marketId: string;
  eventId?: string;
  status?: string;
  result?: string | null;
  title: string;
  openTime?: number | null;
  closeTime?: number | null;
  rulesPrimary?: string;
  rulesSecondary?: string;
  pricing?: JupiterPredictPricingDto | null;
  imageUrl?: string | null;
  image?: string | null;
  icon?: string | null;
  metadata?: {
    imageUrl?: string | null;
    title?: string;
  } | null;
  outcomes?: string[];
}

export interface JupiterPredictEventDto {
  eventId: string;
  isActive?: boolean;
  isLive?: boolean;
  category?: string;
  subcategory?: string;
  imageUrl?: string | null;
  image?: string | null;
  icon?: string | null;
  metadata?: {
    slug?: string;
    title?: string;
    isLive?: boolean;
    series?: string;
    eventId?: string;
    imageUrl?: string | null;
    subtitle?: string;
    closeTime?: string | null;
  };
  volumeUsd?: string | number | null;
  volume24hr?: string | number | null;
  closeCondition?: string;
  markets?: JupiterPredictChildMarketDto[];
}

export type PredictMarketApiPayload =
  | PredictMarketDetail
  | JupiterPredictEventDto
  | JupiterPredictChildMarketDto;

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
  transaction?: string;
  executionContext?: Record<string, FirewallJsonValue>;
  instructions?: PredictInstruction[];
  recentBlockhash?: string;
  lastValidBlockHeight?: number;
  expectedShares?: string;
  feeUsdc?: string;
}

export interface PredictPosition {
  marketId: string;
  eventId?: string;
  title?: string;
  imageUrl?: string;
  category: string | null;
  side: PredictSide;
  shares: string;
  valueUsd?: number;
  pnlUsd?: number;
  phase: PredictPhase;
  claimable: boolean;
  claimed: boolean;
  outcome: PredictSide | null;
}

export interface PredictHistoryPoint {
  readonly t: number;
  readonly p: number;
}

export interface PredictHistorySeries {
  readonly marketId: string;
  readonly name: string;
  readonly currentPct: number;
  readonly points: readonly PredictHistoryPoint[];
}

export interface PredictMarketHistoryResponse {
  readonly eventId: string;
  readonly timeframe: '1D' | '1W' | '1M' | 'ALL';
  readonly series: readonly PredictHistorySeries[];
}

interface MarketHistoryEnvelope {
  success?: boolean;
  data?: PredictMarketHistoryResponse;
}

interface MarketEnvelope {
  success?: boolean;
  data?: PredictMarketApiPayload;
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

interface JupiterPositionItemDto {
  pubkey?: string;
  marketId?: string;
  eventId?: string;
  marketTitle?: string;
  eventTitle?: string;
  title?: string;
  imageUrl?: string | null;
  category?: string | null;
  isYes?: boolean;
  side?: PredictSide;
  contracts?: string | number;
  shares?: string | number;
  valueUsd?: string | number;
  pnlUsd?: string | number;
  phase?: PredictPhase;
  claimable?: boolean;
  claimed?: boolean;
  outcome?: PredictSide | null;
}

interface PositionsEnvelope {
  success?: boolean;
  data?: {
    wallet?: string;
    positions?:
      | PredictPosition[]
      | {
          data?: JupiterPositionItemDto[];
        };
  };
}

function normalizePositionDto(dto: JupiterPositionItemDto): PredictPosition {
  const rawShares = dto.shares ?? dto.contracts ?? '0';
  const numShares = Number(rawShares);

  const formattedShares =
    Number.isFinite(numShares) && numShares >= 100_000
      ? (numShares / 1_000_000).toFixed(2)
      : String(rawShares);

  const rawValue = dto.valueUsd !== undefined ? Number(dto.valueUsd) : undefined;

  const valueUsd =
    rawValue !== undefined && Number.isFinite(rawValue)
      ? rawValue >= 10_000
        ? rawValue / 1_000_000
        : rawValue
      : undefined;

  const rawPnl = dto.pnlUsd !== undefined ? Number(dto.pnlUsd) : undefined;

  const pnlUsd =
    rawPnl !== undefined && Number.isFinite(rawPnl)
      ? Math.abs(rawPnl) >= 10_000
        ? rawPnl / 1_000_000
        : rawPnl
      : undefined;

  return {
    marketId: dto.marketId ?? dto.pubkey ?? '',
    eventId: dto.eventId,
    title: dto.marketTitle ?? dto.eventTitle ?? dto.title,
    imageUrl: dto.imageUrl ?? undefined,
    category: dto.category ?? null,
    side: dto.side ?? (dto.isYes === false ? 'no' : 'yes'),
    shares: formattedShares,
    valueUsd,
    pnlUsd,
    phase: dto.phase ?? 'primary',
    claimable: dto.claimable === true,
    claimed: dto.claimed === true,
    outcome: dto.outcome ?? null,
  };
}

export async function fetchPredictMarket(marketId: string): Promise<PredictMarketApiPayload> {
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

export async function fetchPredictMarketHistory(
  marketId: string,
  timeframe: '1D' | '1W' | '1M' | 'ALL',
  outcomeMarketIds?: readonly string[],
): Promise<PredictMarketHistoryResponse> {
  const path = `${Endpoints.prediction.markets}/${encodeURIComponent(marketId)}/history`;

  const envelope =
    outcomeMarketIds !== undefined && outcomeMarketIds.length > 0
      ? await apiClient.request<MarketHistoryEnvelope, undefined>({
          method: 'GET',
          path,
          query: { timeframe, marketIds: outcomeMarketIds.slice(0, 6).join(',') },
          auth: true,
          parse: parseJsonBody<MarketHistoryEnvelope>,
        })
      : await apiClient.request<MarketHistoryEnvelope, undefined>({
          method: 'GET',
          path,
          query: { timeframe },
          auth: true,
          parse: parseJsonBody<MarketHistoryEnvelope>,
        });

  if (envelope.data === undefined) {
    return {
      eventId: marketId,
      timeframe,
      series: [],
    };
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

  const rawPositions = envelope.data?.positions;

  if (Array.isArray(rawPositions)) {
    return rawPositions;
  }

  if (rawPositions && Array.isArray(rawPositions.data)) {
    return rawPositions.data.map(normalizePositionDto);
  }

  return [];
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

export interface PreparedPredictionPositionTx {
  readonly transaction: string;
  readonly executionContext?: Record<string, FirewallJsonValue>;
}

interface PreparedPositionEnvelope {
  success?: boolean;
  data?: PreparedPredictionPositionTx;
}

export async function prepareClosePredictionPosition(
  positionPubkey: string,
): Promise<PreparedPredictionPositionTx> {
  const envelope = await apiClient.request<PreparedPositionEnvelope, Record<string, never>>({
    method: 'POST',
    path: `${Endpoints.prediction.positions}/${encodeURIComponent(positionPubkey)}/close`,
    body: {},
    auth: true,
    retry: false,
    parse: parseJsonBody<PreparedPositionEnvelope>,
  });

  if (envelope.data === undefined || !envelope.data.transaction) {
    throw new Error('Prediction close transaction builder did not return a transaction.');
  }

  return envelope.data;
}

export async function prepareClaimPredictionPosition(
  positionPubkey: string,
): Promise<PreparedPredictionPositionTx> {
  const envelope = await apiClient.request<PreparedPositionEnvelope, Record<string, never>>({
    method: 'POST',
    path: `${Endpoints.prediction.positions}/${encodeURIComponent(positionPubkey)}/claim`,
    body: {},
    auth: true,
    retry: false,
    parse: parseJsonBody<PreparedPositionEnvelope>,
  });

  if (envelope.data === undefined || !envelope.data.transaction) {
    throw new Error('Prediction claim transaction builder did not return a transaction.');
  }

  return envelope.data;
}

export async function submitSignedPredictionTransaction(input: {
  readonly signedTransaction: string;
  readonly executionContext: Record<string, FirewallJsonValue>;
}): Promise<{ readonly signature: string; readonly status: string }> {
  const envelope = await apiClient.request<
    { success?: boolean; data?: { signature: string; status: string } },
    { signedTransaction: string; executionContext: Record<string, FirewallJsonValue> }
  >({
    method: 'POST',
    path: Endpoints.prediction.submit,
    body: input,
    auth: true,
    retry: false,
    parse: parseJsonBody<{ success?: boolean; data?: { signature: string; status: string } }>,
  });

  if (envelope.data === undefined || !envelope.data.signature) {
    throw new Error('Prediction execution response did not include a signature.');
  }

  return {
    signature: envelope.data.signature,
    status: envelope.data.status,
  };
}
