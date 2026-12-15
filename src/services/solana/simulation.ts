import { base64ToBytes } from './codec';
import type { ParsedAccountData, RpcTransactionError, SimulatedInnerInstructionGroup } from './rpcClient';
import { rpcClient } from './rpcClient';
import { getStaticAccountKeys } from './transaction';

/**
 * Transaction simulation + human-readable preview.
 *
 * Strategy (mirrors the legacy app):
 *  1. Read the pre-simulation SOL balance.
 *  2. Simulate the transaction with post-state accounts + inner instructions.
 *  3. Diff the post-state SOL balance against the pre balance (fee included).
 *  4. Decode SPL Token `Transfer` instructions from inner instructions into
 *     human-readable, per-mint deltas.
 */

export interface TokenDelta {
  mint: string;
  decimals: number;
  /** Absolute human-readable amount. */
  amount: number;
  direction: 'sent' | 'received';
}

export interface TransactionPreview {
  success: boolean;
  error?: string;
  /** Signed SOL change for the wallet (negative = spent). */
  solChange: number;
  estimatedFeeSol: number;
  unitsConsumed?: number;
  logSummary: string[];
  tokenDeltas: TokenDelta[];
  innerInstructions?: readonly SimulatedInnerInstructionGroup[];
}

const SOLANA_BASE_FEE_LAMPORTS = 5_000;

const LAMPORTS_PER_SOL = 1_000_000_000;

const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

const TOKEN_TRANSFER_DISCRIMINATOR = 3;

const TOKEN_TRANSFER_CHECKED_DISCRIMINATOR = 12;

const MAX_LOG_LINES = 12;

interface RawTransfer {
  source: string;
  destination: string;
  rawAmount: bigint;
}

function formatTransactionError(err: RpcTransactionError | null): string | undefined {
  if (err === null) {
    return undefined;
  }

  const json = JSON.stringify(err);

  // `simulateTransaction` returns a bare string or an error object; unwrap quotes.
  return json.startsWith('"') && json.endsWith('"') ? json.slice(1, -1) : json;
}

function readU64LE(data: Uint8Array, offset: number): bigint {
  let value = 0n;

  for (let i = 0; i < 8; i++) {
    value |= BigInt(data[offset + i]) << BigInt(i * 8);
  }

  return value;
}

function parseTokenTransfers(
  transactionBase64: string,
  innerInstructions: readonly SimulatedInnerInstructionGroup[],
  resolvedAccountKeys?: readonly string[],
): RawTransfer[] {
  const accountKeys = resolvedAccountKeys ?? getStaticAccountKeys(transactionBase64);
  const transfers: RawTransfer[] = [];

  for (const group of innerInstructions) {
    for (const instruction of group.instructions) {
      const programId = accountKeys[instruction.programIdIndex];

      if (programId !== TOKEN_PROGRAM_ID && programId !== TOKEN_2022_PROGRAM_ID) {
        continue;
      }

      const accounts = instruction.accounts ?? [];

      if (accounts.length < 3 || instruction.data === undefined) {
        continue;
      }

      const bytes = base64ToBytes(instruction.data);
      const discriminator = bytes[0];
      const isTransfer = discriminator === TOKEN_TRANSFER_DISCRIMINATOR && bytes.length >= 9;

      const isTransferChecked =
        discriminator === TOKEN_TRANSFER_CHECKED_DISCRIMINATOR && bytes.length >= 10 && accounts.length >= 4;

      if (!isTransfer && !isTransferChecked) {
        continue;
      }

      const source = accountKeys[accounts[0]];
      const destination = accountKeys[isTransferChecked ? accounts[2] : accounts[1]];

      if (source === undefined || destination === undefined) {
        continue;
      }

      transfers.push({ source, destination, rawAmount: readU64LE(bytes, 1) });
    }
  }

  return transfers;
}

function readTokenAccount(info: ParsedAccountData | string[]): { mint: string; decimals: number } | null {
  if (Array.isArray(info)) {
    return null;
  }

  const parsed = info.parsed?.info;

  if (parsed?.mint === undefined) {
    return null;
  }

  return { mint: parsed.mint, decimals: parsed.tokenAmount?.decimals ?? 0 };
}

async function buildTokenDeltas(
  transactionBase64: string,
  innerInstructions: readonly SimulatedInnerInstructionGroup[],
  userAddress: string,
  resolvedAccountKeys?: readonly string[],
): Promise<TokenDelta[]> {
  const transfers = parseTokenTransfers(transactionBase64, innerInstructions, resolvedAccountKeys);

  if (transfers.length === 0) {
    return [];
  }

  const tokenAccounts = new Set<string>();

  for (const transfer of transfers) {
    tokenAccounts.add(transfer.source);
    tokenAccounts.add(transfer.destination);
  }

  const addresses = [...tokenAccounts];
  let accountInfos: (ParsedAccountData | string[] | null)[] = [];

  try {
    accountInfos = (await rpcClient.getMultipleAccounts(addresses)).map((account) =>
      account === null ? null : account.data,
    );
  } catch (cause: unknown) {
    console.warn('[Simulation] Token account lookup failed:', cause);
  }

  const owners = new Map<string, { mint: string; decimals: number; owner: string | null }>();

  addresses.forEach((address, index) => {
    const info = accountInfos[index];

    if (info === null || info === undefined) {
      return;
    }

    const token = readTokenAccount(info);
    const owner = Array.isArray(info) ? null : (info.parsed?.info?.owner ?? null);

    if (token !== null) {
      owners.set(address, { ...token, owner });
    }
  });

  const byMint = new Map<string, TokenDelta>();

  for (const transfer of transfers) {
    const source = owners.get(transfer.source);
    const destination = owners.get(transfer.destination);
    const isSender = source?.owner === userAddress;
    const isReceiver = destination?.owner === userAddress;

    if (!isSender && !isReceiver) {
      continue;
    }

    const token = isSender ? source : destination;

    if (token === undefined) {
      continue;
    }

    const existing = byMint.get(token.mint);
    const rawDelta = isSender ? -transfer.rawAmount : transfer.rawAmount;
    const human = Number(rawDelta) / Math.pow(10, token.decimals);
    const nextAmount = (existing?.direction === 'sent' ? -existing.amount : existing?.amount ?? 0) + human;

    byMint.set(token.mint, {
      mint: token.mint,
      decimals: token.decimals,
      amount: Math.abs(nextAmount),
      direction: nextAmount < 0 ? 'sent' : 'received',
    });
  }

  return [...byMint.values()].filter((delta) => delta.amount > 0);
}

/**
 * Simulates a serialized transaction and returns a human-readable preview for
 * the approval sheet. Never throws for simulation failures — it returns a
 * `success: false` preview instead.
 */
export async function previewTransaction(
  transactionBase64: string,
  userAddress: string,
  resolvedAccountKeys?: readonly string[],
): Promise<TransactionPreview> {
  const estimatedFeeSol = SOLANA_BASE_FEE_LAMPORTS / LAMPORTS_PER_SOL;

  let preSolLamports = 0;

  try {
    preSolLamports = await rpcClient.getBalance(userAddress);
  } catch (cause: unknown) {
    console.warn('[Simulation] Pre-balance read failed:', cause);
  }

  const simulation = await rpcClient.simulateTransaction(transactionBase64, [userAddress]);
  const logSummary = (simulation.logs ?? []).slice(-MAX_LOG_LINES);

  if (simulation.err !== null) {
    return {
      success: false,
      error: formatTransactionError(simulation.err) ?? 'Transaction simulation failed',
      solChange: 0,
      estimatedFeeSol,
      unitsConsumed: simulation.unitsConsumed,
      logSummary,
      tokenDeltas: [],
    };
  }

  const postAccount = simulation.accounts?.[0];

  const solChange =
    postAccount === null || postAccount === undefined
      ? 0
      : (postAccount.lamports - preSolLamports + SOLANA_BASE_FEE_LAMPORTS) / LAMPORTS_PER_SOL;

  let tokenDeltas: TokenDelta[] = [];

  try {
    tokenDeltas = await buildTokenDeltas(
      transactionBase64,
      simulation.innerInstructions ?? [],
      userAddress,
      resolvedAccountKeys,
    );
  } catch (cause: unknown) {
    console.warn('[Simulation] Token delta parsing failed:', cause);
  }

  return {
    success: true,
    solChange,
    estimatedFeeSol,
    unitsConsumed: simulation.unitsConsumed,
    logSummary,
    tokenDeltas,
    innerInstructions: simulation.innerInstructions ?? [],
  };
}
