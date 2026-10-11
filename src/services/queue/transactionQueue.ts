import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage, subscribeToStorage } from '@/services/storage/nonSecretStorage';
import { retryWithExponentialDelay } from '@/services/network/exponentialRetry';

export type QueuedTransactionStatus =
  | 'pending'
  | 'broadcasting'
  | 'confirmed'
  | 'expired'
  | 'failed';

export interface QueuedTransaction {
  /** Unique ID for the queued transaction item */
  id: string;
  /** Serialized signed transaction in base64 */
  rawTx: string;
  /** Blockhash attached to the transaction */
  recentBlockhash: string;
  /** Human-readable recipient address */
  recipient: string;
  /** Human-readable transfer amount or metadata */
  amount: string;
  /** Token symbol (e.g. 'SOL', 'USDC') */
  symbol: string;
  /** Action type */
  type: 'transfer' | 'swap' | 'dapp' | 'generic';
  /** Timestamp when transaction was created/queued (ms) */
  createdAt: number;
  /** Timestamp of last broadcast attempt (ms) */
  lastAttemptAt?: number;
  /** Number of broadcast attempts */
  retryCount: number;
  /** Current queue lifecycle status */
  status: QueuedTransactionStatus;
  /** On-chain transaction signature if broadcasted */
  txHash?: string;
  /** Failure or expiration error message */
  error?: string;
}

export type QueuedTransactionInput = Omit<
  QueuedTransaction,
  'id' | 'createdAt' | 'retryCount' | 'status'
>;

/**
 * Solana blockhashes expire after 150 slots (~60-90 seconds).
 * Any transaction queued longer than 90 seconds cannot be broadcast
 * without fetching a fresh blockhash and re-signing.
 */
export const DEFAULT_BLOCKHASH_EXPIRY_MS = 90_000;

export interface ProcessQueueResult {
  processed: number;
  succeeded: number;
  failed: number;
  expired: number;
}

function loadQueue(): QueuedTransaction[] {
  try {
    const raw = nonSecretStorage.getString(StorageKeys.queueTransactions);

    if (!raw) return [];
    const parsed = JSON.parse(raw);

    return Array.isArray(parsed) ? parsed : [];
  } catch (error: unknown) {
    console.error('[TransactionQueue] Failed to load queued transactions:', error);

    return [];
  }
}

function saveQueue(queue: QueuedTransaction[]): void {
  try {
    nonSecretStorage.setString(StorageKeys.queueTransactions, JSON.stringify(queue));
  } catch (error: unknown) {
    console.error('[TransactionQueue] Failed to persist queued transactions:', error);
  }
}

/**
 * MMKV-backed offline transaction queue with Solana blockhash validity enforcement.
 *
 * Persists serialized signed transactions and transaction metadata only.
 * NEVER stores private keys, seed phrases, or sensitive authentication secrets.
 */
export const transactionQueue = {
  /**
   * Enqueues a prepared transaction for broadcast.
   */
  enqueueTransaction(input: QueuedTransactionInput): QueuedTransaction {
    const queue = loadQueue();

    const item: QueuedTransaction = {
      ...input,
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      createdAt: Date.now(),
      retryCount: 0,
      status: 'pending',
    };

    queue.push(item);
    saveQueue(queue);

    return item;
  },

  /**
   * Retrieves all queued transactions.
   */
  getQueuedTransactions(): QueuedTransaction[] {
    return loadQueue();
  },

  /**
   * Retrieves only pending transactions.
   */
  getPendingTransactions(): QueuedTransaction[] {
    return loadQueue().filter((item) => item.status === 'pending');
  },

  /**
   * Updates status and optional metadata of a queued transaction.
   */
  updateTransactionStatus(
    id: string,
    status: QueuedTransactionStatus,
    details?: { error?: string; txHash?: string },
  ): void {
    const queue = loadQueue();
    const index = queue.findIndex((item) => item.id === id);

    if (index === -1) return;

    const current = queue[index];

    const updated: QueuedTransaction = {
      ...current,
      status,
      lastAttemptAt: Date.now(),
    };

    if (details?.txHash !== undefined) {
      updated.txHash = details.txHash;
    }

    if (details?.error !== undefined) {
      updated.error = details.error;
    }

    queue[index] = updated;

    saveQueue(queue);
  },

  /**
   * Removes a transaction from the queue by ID.
   */
  removeQueuedTransaction(id: string): void {
    const queue = loadQueue();
    const filtered = queue.filter((item) => item.id !== id);
    saveQueue(filtered);
  },

  /**
   * Removes all completed ('confirmed') transactions.
   */
  clearCompletedTransactions(): void {
    const queue = loadQueue();
    const filtered = queue.filter((item) => item.status !== 'confirmed');
    saveQueue(filtered);
  },

  /**
   * Removes all expired transactions.
   */
  clearExpiredTransactions(): void {
    const queue = loadQueue();
    const filtered = queue.filter((item) => item.status !== 'expired');
    saveQueue(filtered);
  },

  /**
   * Processes all pending transactions.
   *
   * Verifies blockhash expiry window prior to broadcast:
   * - If transaction was queued > 90 seconds ago, it is marked as 'expired'
   *   to prevent sending with an invalid blockhash.
   * - Valid transactions are dispatched via the provided sender callback with
   *   exponential retry.
   */
  async processPendingTransactions(
    sender: (rawTx: string) => Promise<string>,
    options?: {
      maxExpiryMs?: number;
      maxRetries?: number;
      baseDelayMs?: number;
      maxDelayMs?: number;
    },
  ): Promise<ProcessQueueResult> {
    const maxExpiryMs = options?.maxExpiryMs ?? DEFAULT_BLOCKHASH_EXPIRY_MS;
    const maxRetries = options?.maxRetries ?? 3;
    const baseDelayMs = options?.baseDelayMs ?? 800;
    const maxDelayMs = options?.maxDelayMs ?? 10000;

    const result: ProcessQueueResult = {
      processed: 0,
      succeeded: 0,
      failed: 0,
      expired: 0,
    };

    const pending = this.getPendingTransactions();
    const now = Date.now();

    for (const item of pending) {
      result.processed++;

      // Check blockhash expiry
      if (now - item.createdAt > maxExpiryMs) {
        this.updateTransactionStatus(item.id, 'expired', {
          error: 'Blockhash expired while offline. Please re-sign transaction with fresh blockhash.',
        });
        result.expired++;
        continue;
      }

      this.updateTransactionStatus(item.id, 'broadcasting');

      try {
        const txHash = await retryWithExponentialDelay(
          () => sender(item.rawTx),
          {
            maxRetries,
            baseDelayMs,
            maxDelayMs,
            jitter: true,
          },
        );

        this.updateTransactionStatus(item.id, 'confirmed', { txHash });
        result.succeeded++;
      } catch (broadcastError: unknown) {
        const message =
          broadcastError instanceof Error
            ? broadcastError.message
            : String(broadcastError);

        this.updateTransactionStatus(item.id, 'failed', { error: message });
        result.failed++;
      }
    }

    return result;
  },

  /**
   * Subscribes to changes in the transaction queue.
   */
  subscribe(listener: () => void): () => void {
    return subscribeToStorage(StorageKeys.queueTransactions, listener);
  },
};
