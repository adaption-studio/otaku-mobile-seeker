import { beforeEach, describe, expect, it, mock } from 'bun:test';

const memoryStore = new Map<string, string>();

mock.module('@/services/storage/nonSecretStorage', () => ({
  nonSecretStorage: {
    getString: (key: string) => memoryStore.get(key),
    setString: (key: string, val: string) => {
      memoryStore.set(key, val);
    },
    remove: (key: string) => {
      memoryStore.delete(key);
    },
  },
  subscribeToStorage: () => () => {},
}));

describe('transactionQueue', () => {
  let transactionQueue: typeof import('@/services/queue/transactionQueue').transactionQueue;

  beforeEach(async () => {
    memoryStore.clear();
    const mod = await import('@/services/queue/transactionQueue');
    transactionQueue = mod.transactionQueue;
  });

  it('enqueues a prepared transaction with pending status', () => {
    const tx = transactionQueue.enqueueTransaction({
      rawTx: 'dGVzdFRyYW5zYWN0aW9u',
      recentBlockhash: '4h981kjd981237198273',
      recipient: 'So11111111111111111111111111111111111111112',
      amount: '1.5',
      symbol: 'SOL',
      type: 'transfer',
    });

    expect(tx.id).toBeDefined();
    expect(tx.status).toBe('pending');
    expect(tx.retryCount).toBe(0);
    expect(tx.createdAt).toBeGreaterThan(0);

    const all = transactionQueue.getQueuedTransactions();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe(tx.id);
  });

  it('filters pending transactions correctly', () => {
    const tx1 = transactionQueue.enqueueTransaction({
      rawTx: 'tx1',
      recentBlockhash: 'hash1',
      recipient: 'addr1',
      amount: '10',
      symbol: 'USDC',
      type: 'transfer',
    });

    const tx2 = transactionQueue.enqueueTransaction({
      rawTx: 'tx2',
      recentBlockhash: 'hash2',
      recipient: 'addr2',
      amount: '20',
      symbol: 'USDC',
      type: 'transfer',
    });

    transactionQueue.updateTransactionStatus(tx1.id, 'confirmed', { txHash: 'sig123' });

    const pending = transactionQueue.getPendingTransactions();
    expect(pending).toHaveLength(1);
    expect(pending[0].id).toBe(tx2.id);
  });

  it('marks transactions as expired if blockhash validity window has passed', async () => {
    const _tx = transactionQueue.enqueueTransaction({
      rawTx: 'txOld',
      recentBlockhash: 'oldHash',
      recipient: 'addr',
      amount: '1',
      symbol: 'SOL',
      type: 'transfer',
    });

    // Artificially age the transaction
    const all = transactionQueue.getQueuedTransactions();
    all[0].createdAt = Date.now() - 100_000; // 100 seconds ago
    memoryStore.set('queue.transactions', JSON.stringify(all));

    const sender = mock(() => Promise.resolve('sig'));

    const result = await transactionQueue.processPendingTransactions(sender, {
      maxExpiryMs: 90_000,
    });

    expect(result.processed).toBe(1);
    expect(result.expired).toBe(1);
    expect(result.succeeded).toBe(0);
    expect(sender).not.toHaveBeenCalled();

    const updated = transactionQueue.getQueuedTransactions();
    expect(updated[0].status).toBe('expired');
    expect(updated[0].error).toContain('Blockhash expired');
  });

  it('broadcasts valid transactions with retry and updates status to confirmed', async () => {
    const _tx = transactionQueue.enqueueTransaction({
      rawTx: 'freshTx',
      recentBlockhash: 'freshHash',
      recipient: 'addr',
      amount: '2.5',
      symbol: 'SOL',
      type: 'transfer',
    });

    const sender = mock(() => Promise.resolve('signature_success_999'));
    const result = await transactionQueue.processPendingTransactions(sender);

    expect(result.processed).toBe(1);
    expect(result.succeeded).toBe(1);
    expect(result.failed).toBe(0);
    expect(sender).toHaveBeenCalledTimes(1);

    const updated = transactionQueue.getQueuedTransactions();
    expect(updated[0].status).toBe('confirmed');
    expect(updated[0].txHash).toBe('signature_success_999');
  });

  it('handles broadcast failures cleanly with failed status and error message', async () => {
    const _tx = transactionQueue.enqueueTransaction({
      rawTx: 'failingTx',
      recentBlockhash: 'freshHash',
      recipient: 'addr',
      amount: '0.1',
      symbol: 'SOL',
      type: 'transfer',
    });

    const sender = mock(() => Promise.reject(new Error('RPC node timed out')));

    const result = await transactionQueue.processPendingTransactions(sender, {
      maxRetries: 1,
      baseDelayMs: 5,
    });

    expect(result.processed).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.succeeded).toBe(0);

    const updated = transactionQueue.getQueuedTransactions();
    expect(updated[0].status).toBe('failed');
    expect(updated[0].error).toContain('RPC node timed out');
  });

  it('clears completed and expired transactions', () => {
    const tx1 = transactionQueue.enqueueTransaction({
      rawTx: 'tx1',
      recentBlockhash: 'h1',
      recipient: 'a1',
      amount: '1',
      symbol: 'SOL',
      type: 'transfer',
    });

    const tx2 = transactionQueue.enqueueTransaction({
      rawTx: 'tx2',
      recentBlockhash: 'h2',
      recipient: 'a2',
      amount: '2',
      symbol: 'SOL',
      type: 'transfer',
    });

    transactionQueue.updateTransactionStatus(tx1.id, 'confirmed');
    transactionQueue.updateTransactionStatus(tx2.id, 'expired');

    expect(transactionQueue.getQueuedTransactions()).toHaveLength(2);

    transactionQueue.clearCompletedTransactions();
    expect(transactionQueue.getQueuedTransactions()).toHaveLength(1);

    transactionQueue.clearExpiredTransactions();
    expect(transactionQueue.getQueuedTransactions()).toHaveLength(0);
  });
});
