import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { ApiError } from '@/services/api/apiError';

const memoryStore = new Map<string, string>();

mock.module('@/services/storage/nonSecretStorage', () => ({
  nonSecretStorage: {
    getString: (key: string) => memoryStore.get(key),
    setString: (key: string, value: string) => {
      memoryStore.set(key, value);
    },
    remove: (key: string) => {
      memoryStore.delete(key);
    },
  },
  subscribeToStorage: () => () => {},
}));

const requestMock = mock(async () => undefined);

mock.module('@/services/api/apiClient', () => ({
  apiClient: {
    request: requestMock,
    newIdempotencyKey: () => `idem-${memoryStore.size}-${Math.random().toString(36).slice(2, 8)}`,
  },
}));

describe('requestQueue', () => {
  let requestQueue: typeof import('@/services/queue/requestQueue').requestQueue;

  beforeEach(async () => {
    memoryStore.clear();
    requestMock.mockClear();
    const mod = await import('@/services/queue/requestQueue');
    requestQueue = mod.requestQueue;
  });

  it('enqueues a request with an idempotency key', () => {
    const item = requestQueue.enqueue({
      kind: 'push.register',
      method: 'POST',
      path: '/api/v1/push/register',
      body: { pushToken: 'token', platform: 'expo' },
    });

    expect(item.status).toBe('pending');
    expect(item.idempotencyKey.length).toBeGreaterThan(0);
    expect(requestQueue.getPendingRequests()).toHaveLength(1);
  });

  it('dedupes a pending request by its idempotency key', () => {
    const input = {
      kind: 'push.register' as const,
      method: 'POST' as const,
      path: '/api/v1/push/register',
      body: { pushToken: 'token' },
      idempotencyKey: 'fixed-key',
    };

    const first = requestQueue.enqueue(input);
    const second = requestQueue.enqueue(input);

    expect(second.id).toBe(first.id);
    expect(requestQueue.getQueuedRequests()).toHaveLength(1);
  });

  it('replays and removes a request on success', async () => {
    requestQueue.enqueue({ kind: 'push.unregister', method: 'POST', path: '/api/v1/push/unregister' });

    const result = await requestQueue.processPendingRequests(async () => undefined);

    expect(result.succeeded).toBe(1);
    expect(result.remaining).toBe(0);
    expect(requestQueue.getQueuedRequests()).toHaveLength(0);
  });

  it('keeps the queue pending when the executor reports offline', async () => {
    requestQueue.enqueue({ kind: 'push.register', method: 'POST', path: '/api/v1/push/register' });

    const result = await requestQueue.processPendingRequests(async () => {
      throw new ApiError('offline', 'offline');
    });

    expect(result.succeeded).toBe(0);
    expect(requestQueue.getPendingRequests()).toHaveLength(1);
  });
});
