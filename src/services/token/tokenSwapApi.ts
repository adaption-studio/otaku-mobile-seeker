import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

/**
 * Jupiter swap via the backend (`/api/v1/token/quote` → `/swap` → `/submit-transaction`).
 *
 * `quoteResponse` is an opaque Jupiter quote: it is received and returned
 * verbatim (the backend re-validates and rebuilds from it). The declared fields
 * are the ones we read; the full object survives the JSON round-trip.
 */
export interface JupiterQuote {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  slippageBps?: number;
  requestId?: string;
  /** USD value of the output, when Jupiter provides it (string or number). */
  outUsdValue?: string | number;
}

export interface SwapQuote {
  inputMint: string;
  outputMint: string;
  inAmount: number;
  outAmount: number;
  priceImpactPct: string | number;
  slippageBps?: number;
  quoteResponse: JupiterQuote;
}

export interface QuoteRequest {
  inputMint: string;
  outputMint: string;
  /** Positive integer amount in token base units (lamports / atoms). */
  amount: string;
  slippageBps?: number;
}

export interface BuiltSwap {
  swapTransaction: string;
  jupiterRequestId: string;
}

interface QuoteEnvelope {
  success?: boolean;
  data?: SwapQuote;
}

interface BuildEnvelope {
  success?: boolean;
  swapTransaction?: string;
  jupiterRequestId?: string;
}

interface SubmitEnvelope {
  success?: boolean;
  signature?: string;
}

/** Requests a Jupiter swap quote using exact token base units. */
export async function getSwapQuote(request: QuoteRequest): Promise<SwapQuote> {
  const envelope = await apiClient.request<QuoteEnvelope, { inputMint: string; outputMint: string; amount: string; slippageBps: number }>({
    method: 'POST',
    path: Endpoints.token.quote,
    body: { inputMint: request.inputMint, outputMint: request.outputMint, amount: request.amount, slippageBps: request.slippageBps ?? 50 },
    auth: true,
    parse: parseJsonBody<QuoteEnvelope>,
  });

  if (envelope.data === undefined) {
    throw new Error('The swap quote response did not include data.');
  }

  return envelope.data;
}

/** Builds the unsigned swap transaction from a quote. */
export async function buildSwapTransaction(quoteResponse: JupiterQuote): Promise<BuiltSwap> {
  const envelope = await apiClient.request<BuildEnvelope, { quoteResponse: JupiterQuote; gasless: boolean }>({
    method: 'POST',
    path: Endpoints.token.swap,
    body: { quoteResponse, gasless: false },
    auth: true,
    retry: false,
    parse: parseJsonBody<BuildEnvelope>,
  });

  if (envelope.swapTransaction === undefined || envelope.jupiterRequestId === undefined) {
    throw new Error('The swap build response did not include a transaction.');
  }

  return { swapTransaction: envelope.swapTransaction, jupiterRequestId: envelope.jupiterRequestId };
}

/** Submits a signed swap or perpetual transaction for broadcast. */
export async function submitSwapTransaction(input: {
  signedTransaction: string;
  jupiterRequestId?: string;
}): Promise<string> {
  const envelope = await apiClient.request<
    SubmitEnvelope,
    { signedTransaction: string; jupiterRequestId?: string }
  >({
    method: 'POST',
    path: Endpoints.token.submit,
    body:
      input.jupiterRequestId !== undefined
        ? { signedTransaction: input.signedTransaction, jupiterRequestId: input.jupiterRequestId }
        : { signedTransaction: input.signedTransaction },
    auth: true,
    retry: false,
    parse: parseJsonBody<SubmitEnvelope>,
  });

  if (envelope.signature === undefined) {
    throw new Error('The submit response did not include a signature.');
  }

  return envelope.signature;
}
