import { metadataByMint, NATIVE_SOL_MINT } from '@/shared/tokens/tokenMetadata';

import type { TokenTransfer, Transaction } from './historyTypes';

/** Ignore tiny SOL routing fees when a non-SOL token is part of a swap. */
const SOL_ROUTING_DUST_THRESHOLD = 0.01;

export type TransactionRowKind = 'swap' | 'transfer' | 'fallback';

export type HistoryFilterTab = 'all' | 'transfers' | 'trades';

export interface ResolvedTransactionRow {
  readonly kind: TransactionRowKind;
  readonly tokenName: string;
  readonly amount: string;
  readonly statusLabel: string;
  readonly isIncoming: boolean;
  readonly iconUrl?: string;
  readonly primaryMint?: string;
  readonly counterparty?: string;
  readonly symbol: string;
  readonly filterCategory: 'transfer' | 'trade';
}

function formatCompactAmount(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '0';
  }

  const abs = Math.abs(amount);

  if (abs === 0) {
    return '0';
  }

  if (abs >= 1_000_000) {
    return `${(abs / 1_000_000).toFixed(2)}M`;
  }

  if (abs >= 1_000) {
    return `${(abs / 1_000).toFixed(2)}K`;
  }

  if (abs >= 1) {
    return abs.toFixed(2).replace(/\.?0+$/u, '');
  }

  if (abs >= 0.0001) {
    return abs.toFixed(4).replace(/\.?0+$/u, '');
  }

  return abs.toExponential(2);
}

function cleanSymbol(transfer: TokenTransfer): string {
  const known = metadataByMint(transfer.mint);

  if (known !== null) {
    return known.ticker.replace(/^\$/u, '');
  }

  const trimmed = transfer.symbol.trim();

  if (trimmed.length > 0 && trimmed.toUpperCase() !== 'UNKNOWN') {
    return trimmed;
  }

  if (transfer.mint.length >= 8) {
    return `${transfer.mint.slice(0, 4)}…${transfer.mint.slice(-4)}`;
  }

  return 'Token';
}

function inferSwapLegs(
  transfers: readonly TokenTransfer[],
): { from: TokenTransfer; to: TokenTransfer } | null {
  if (transfers.length < 2) {
    return null;
  }

  const hasNonSolToken = transfers.some((t) => t.mint !== NATIVE_SOL_MINT);

  const outs = transfers.filter((transfer) => {
    if (transfer.direction !== 'out') {
      return false;
    }

    if (
      hasNonSolToken &&
      transfer.mint === NATIVE_SOL_MINT &&
      transfer.amount < SOL_ROUTING_DUST_THRESHOLD
    ) {
      return false;
    }

    return true;
  });

  const ins = transfers.filter((transfer) => transfer.direction === 'in');

  const primaryOut = [...outs].sort((a, b) => b.amount - a.amount)[0];

  if (primaryOut === undefined) {
    return null;
  }

  const primaryIn = [...ins]
    .filter((transfer) => transfer.mint !== primaryOut.mint)
    .sort((a, b) => b.amount - a.amount)[0];

  if (primaryIn === undefined) {
    return null;
  }

  return { from: primaryOut, to: primaryIn };
}

function pickPrimaryTransfer(transfers: readonly TokenTransfer[]): TokenTransfer | null {
  if (transfers.length === 0) {
    return null;
  }

  const nonSol = transfers.filter((t) => t.mint !== NATIVE_SOL_MINT);
  const pool = nonSol.length > 0 ? nonSol : transfers;

  const incoming = pool.filter((t) => t.direction === 'in');

  if (incoming.length > 0) {
    return [...incoming].sort((a, b) => b.amount - a.amount)[0] ?? null;
  }

  return [...pool].sort((a, b) => b.amount - a.amount)[0] ?? null;
}

export function resolveTransactionDisplay(
  tx: Transaction,
  labels: {
    swap: string;
    received: string;
    sent: string;
    transfer: string;
  },
): ResolvedTransactionRow {
  if (tx.type.toUpperCase() === 'SWAP' && tx.from !== undefined && tx.to !== undefined) {
    const fromSymbol = cleanSymbol(tx.from);
    const toSymbol = cleanSymbol(tx.to);

    return {
      kind: 'swap',
      tokenName: `${fromSymbol} → ${toSymbol}`,
      amount: `+${formatCompactAmount(tx.to.amount)} ${toSymbol}`,
      statusLabel: labels.swap,
      isIncoming: false,
      iconUrl: tx.to.icon,
      primaryMint: tx.to.mint,
      counterparty: tx.to.from ?? tx.from.to,
      symbol: toSymbol,
      filterCategory: 'trade',
    };
  }

  const transfers =
    tx.transfers && tx.transfers.length > 0 ? tx.transfers : tx.tokenTransfers ?? [];

  const swapLegs = inferSwapLegs(transfers);

  if (
    swapLegs !== null &&
    (tx.type.toUpperCase() === 'SWAP' ||
      tx.type.toUpperCase() === 'UNKNOWN' ||
      tx.source === 'DFLOW' ||
      transfers.length >= 2)
  ) {
    const fromSymbol = cleanSymbol(swapLegs.from);
    const toSymbol = cleanSymbol(swapLegs.to);

    return {
      kind: 'swap',
      tokenName: `${fromSymbol} → ${toSymbol}`,
      amount: `+${formatCompactAmount(swapLegs.to.amount)} ${toSymbol}`,
      statusLabel: labels.swap,
      isIncoming: false,
      iconUrl: swapLegs.to.icon,
      primaryMint: swapLegs.to.mint,
      counterparty: swapLegs.to.from ?? swapLegs.from.to,
      symbol: toSymbol,
      filterCategory: 'trade',
    };
  }

  const primary = tx.to ?? tx.from ?? pickPrimaryTransfer(transfers);

  if (primary !== null) {
    const symbol = cleanSymbol(primary);
    const isIn = primary.direction === 'in';

    return {
      kind: 'transfer',
      tokenName: symbol,
      amount: `${isIn ? '+' : '-'}${formatCompactAmount(primary.amount)} ${symbol}`,
      statusLabel: isIn ? labels.received : labels.sent,
      isIncoming: isIn,
      iconUrl: primary.icon,
      primaryMint: primary.mint,
      counterparty: isIn ? primary.from : primary.to,
      symbol,
      filterCategory: 'transfer',
    };
  }

  const fallbackName = tx.description?.trim() || tx.type || labels.transfer;

  return {
    kind: 'fallback',
    tokenName: fallbackName,
    amount: '',
    statusLabel: labels.transfer,
    isIncoming: false,
    symbol: '',
    filterCategory: 'transfer',
  };
}
