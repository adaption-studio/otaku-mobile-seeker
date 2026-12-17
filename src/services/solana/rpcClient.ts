import { parseJsonBody } from '@/services/api/json';
import { retryWithExponentialDelay } from '@/services/network/exponentialRetry';

import { rpcUrlProvider } from './rpcUrl';

/**
 * Minimal, typed Solana JSON-RPC client.
 *
 * Mirrors the legacy app: a single POST per call against the backend-resolved
 * RPC URL, no `Connection` object. Only the methods this wallet needs are
 * implemented, and every response is decoded through a named envelope contract.
 */

export type SolanaCommitment = 'processed' | 'confirmed' | 'finalized';

export interface SendTransactionOptions {
  skipPreflight?: boolean;
  preflightCommitment?: SolanaCommitment;
  maxRetries?: number;
  minContextSlot?: number;
}

type SendTransactionRpcConfig = {
  encoding: 'base64';
  skipPreflight: boolean;
  preflightCommitment: SolanaCommitment;
  maxRetries?: number;
  minContextSlot?: number;
};

/** JSON value shape accepted as a JSON-RPC parameter. */
export type RpcParam = string | number | boolean | null | readonly RpcParam[] | { readonly [key: string]: RpcParam };

export class SolanaRpcError extends Error {
  readonly code: number;

  constructor(message: string, code: number) {
    super(message);
    this.name = 'SolanaRpcError';
    this.code = code;
  }
}

/** Transport-level failure (network/timeout) — safe to retry. */
export class SolanaRpcTransportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SolanaRpcTransportError';
  }
}

interface RpcFault {
  code: number;
  message: string;
}

interface RpcEnvelope<TResult> {
  error?: RpcFault;
  result?: TResult;
}

export interface RpcContext {
  slot: number;
}

export type RpcTransactionError = string | { InstructionError?: [number, string | { Custom: number }] };

export interface RpcTokenAmount {
  amount?: string;
  decimals?: number;
  uiAmountString?: string;
}

export interface ParsedAccountData {
  program?: string;
  parsed?: {
    type?: string;
    info?: {
      mint?: string;
      owner?: string;
      tokenAmount?: RpcTokenAmount;
    };
  };
}

export interface RpcAccountInfo {
  lamports: number;
  owner: string;
  executable?: boolean;
  data: string[] | ParsedAccountData;
}

export interface SimulatedAccount {
  lamports: number;
  owner?: string;
  data?: string[];
}

export interface SimulatedInnerInstruction {
  programIdIndex: number;
  accounts?: number[];
  data?: string;
}

export interface SimulatedInnerInstructionGroup {
  index: number;
  instructions: SimulatedInnerInstruction[];
}

export interface SimulatedTransaction {
  err: RpcTransactionError | null;
  logs?: string[] | null;
  accounts?: (SimulatedAccount | null)[] | null;
  innerInstructions?: SimulatedInnerInstructionGroup[] | null;
  unitsConsumed?: number;
}

export interface SignatureStatus {
  slot: number;
  confirmations: number | null;
  err: RpcTransactionError | null;
  confirmationStatus?: SolanaCommitment;
}

export interface TokenAccountEntry {
  pubkey: string;
  account: RpcAccountInfo;
}

const RPC_TIMEOUT_MS = 20_000;

function rpcBody(method: string, params: readonly RpcParam[]): string {
  return JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });
}

async function rpcSend(body: string): Promise<string> {
  const url = await rpcUrlProvider.get();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), RPC_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body,
      signal: controller.signal,
    });

    const text = await response.text();

    if (!response.ok) {
      throw new SolanaRpcError(`RPC request failed with HTTP ${response.status}.`, response.status);
    }

    return text;
  } catch (cause: unknown) {
    if (cause instanceof SolanaRpcError) {
      throw cause;
    }

    throw new SolanaRpcTransportError('The RPC node could not be reached.');
  } finally {
    clearTimeout(timeout);
  }
}

async function rpcCall<TResult>(method: string, params: readonly RpcParam[]): Promise<TResult> {
  const text = await retryWithExponentialDelay(() => rpcSend(rpcBody(method, params)), {
    maxRetries: 2,
    baseDelayMs: 400,
    maxDelayMs: 3_000,
    shouldRetry: (error) => error instanceof SolanaRpcTransportError,
  });

  const envelope = parseJsonBody<RpcEnvelope<TResult>>(text);

  if (envelope.error !== undefined) {
    throw new SolanaRpcError(envelope.error.message, envelope.error.code);
  }

  if (envelope.result === undefined) {
    throw new SolanaRpcError(`RPC method ${method} returned no result.`, -1);
  }

  return envelope.result;
}

export const rpcClient = {
  async getBalance(address: string, commitment: SolanaCommitment = 'confirmed'): Promise<number> {
    const result = await rpcCall<{ context: RpcContext; value: number }>('getBalance', [address, { commitment }]);

    return result.value;
  },

  async getLatestBlockhash(
    commitment: SolanaCommitment = 'confirmed',
  ): Promise<{ blockhash: string; lastValidBlockHeight: number }> {
    const result = await rpcCall<{ context: RpcContext; value: { blockhash: string; lastValidBlockHeight: number } }>(
      'getLatestBlockhash',
      [{ commitment }],
    );

    return result.value;
  },

  async getAccountInfo(address: string): Promise<RpcAccountInfo | null> {
    const result = await rpcCall<{ context: RpcContext; value: RpcAccountInfo | null }>('getAccountInfo', [
      address,
      { encoding: 'jsonParsed' },
    ]);

    return result.value;
  },

  async getMultipleAccounts(addresses: readonly string[]): Promise<(RpcAccountInfo | null)[]> {
    const result = await rpcCall<{ context: RpcContext; value: (RpcAccountInfo | null)[] }>('getMultipleAccounts', [
      addresses,
      { encoding: 'jsonParsed' },
    ]);

    return result.value;
  },

  async getTokenAccountsByOwner(owner: string, programId: string): Promise<TokenAccountEntry[]> {
    const result = await rpcCall<{ context: RpcContext; value: TokenAccountEntry[] }>('getTokenAccountsByOwner', [
      owner,
      { programId },
      { encoding: 'jsonParsed' },
    ]);

    return result.value;
  },

  async simulateTransaction(transactionBase64: string, accountsToReturn: readonly string[]): Promise<SimulatedTransaction> {
    const result = await rpcCall<{ context: RpcContext; value: SimulatedTransaction }>('simulateTransaction', [
      transactionBase64,
      {
        encoding: 'base64',
        replaceRecentBlockhash: true,
        commitment: 'confirmed',
        innerInstructions: true,
        accounts: { encoding: 'jsonParsed', addresses: accountsToReturn },
      },
    ]);

    return result.value;
  },

  async sendTransaction(
    transactionBase64: string,
    options?: SendTransactionOptions
  ): Promise<string> {
    const rpcConfig: SendTransactionRpcConfig = {
      encoding: 'base64',
      skipPreflight: options?.skipPreflight ?? false,
      preflightCommitment: options?.preflightCommitment ?? 'confirmed',
    };

    if (options?.maxRetries !== undefined) {
      rpcConfig.maxRetries = options.maxRetries;
    }

    if (options?.minContextSlot !== undefined) {
      rpcConfig.minContextSlot = options.minContextSlot;
    }

    return rpcCall<string>('sendTransaction', [transactionBase64, rpcConfig]);
  },

  async getSignatureStatuses(signatures: readonly string[]): Promise<(SignatureStatus | null)[]> {
    const result = await rpcCall<{ context: RpcContext; value: (SignatureStatus | null)[] }>('getSignatureStatuses', [
      signatures,
      { searchTransactionHistory: true },
    ]);

    return result.value;
  },

  async getTokenDecimals(mint: string): Promise<number | null> {
    const result = await rpcCall<{
      context: RpcContext;
      value: { decimals: number } | null;
    }>('getTokenSupply', [mint]);

    const decimals = result.value?.decimals;

    return decimals !== undefined && Number.isInteger(decimals) && decimals >= 0 && decimals <= 18
      ? decimals
      : null;
  },
};
