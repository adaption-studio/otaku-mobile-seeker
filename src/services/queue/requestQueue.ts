import { ApiError, isTransientApiError } from '@/services/api/apiError';
import { apiClient } from '@/services/api/apiClient';
import { ignoreResponse, parseJsonBody } from '@/services/api/json';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage, subscribeToStorage } from '@/services/storage/nonSecretStorage';
import type { PushPlatform } from '@/services/notifications/pushApi';

/**
 * Offline request queue.
 *
 * Mutating backend calls that fail while offline (or on a transient network
 * error) are persisted to MMKV and replayed automatically once connectivity
 * returns. Each item carries a stable `Idempotency-Key` so a replay can never
 * double-execute server-side. Only non-secret request metadata is stored.
 */
export type QueuedRequestKind = 'push.register' | 'push.unregister' | 'auth.logout' | 'referral.register';

export type QueuedRequestMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type QueuedRequestStatus = 'pending' | 'failed';

/** Concrete, closed set of request bodies this queue ever carries. */
export type QueuedRequestBody = {
  pushToken?: string;
  platform?: PushPlatform;
  refreshToken?: string;
  code?: string;
};

export type QueuedRequest = {
  id: string;
  kind: QueuedRequestKind;
  method: QueuedRequestMethod;
  path: string;
  body?: QueuedRequestBody;
  headers?: Record<string, string>;
  idempotencyKey: string;
  createdAt: number;
  retryCount: number;
  status: QueuedRequestStatus;
  lastError?: string;
};

export type QueuedRequestInput = {
  kind: QueuedRequestKind;
  method: QueuedRequestMethod;
  path: string;
  body?: QueuedRequestBody;
  headers?: Record<string, string>;
  idempotencyKey?: string;
};

export type RequestQueueResult = {
  processed: number;
  succeeded: number;
  failed: number;
  remaining: number;
};

const MAX_RETRIES = 5;

function loadQueue(): QueuedRequest[] {
  try {
    const raw = nonSecretStorage.getString(StorageKeys.queueRequests);

    if (raw === undefined || raw.length === 0) {
      return [];
    }

    return parseJsonBody<QueuedRequest[]>(raw);
  } catch (error: unknown) {
    console.error('[RequestQueue] Failed to load queue:', error);

    return [];
  }
}

function saveQueue(queue: QueuedRequest[]): void {
  try {
    nonSecretStorage.setString(StorageKeys.queueRequests, JSON.stringify(queue));
  } catch (error: unknown) {
    console.error('[RequestQueue] Failed to persist queue:', error);
  }
}

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : 'Request failed';
}

function removeById(id: string): void {
  saveQueue(loadQueue().filter((item) => item.id !== id));
}

function updateItem(id: string, patch: Partial<QueuedRequest>): void {
  saveQueue(loadQueue().map((item) => (item.id === id ? { ...item, ...patch } : item)));
}

async function defaultExecutor(item: QueuedRequest): Promise<void> {
  await apiClient.request<void, QueuedRequestBody>({
    method: item.method,
    path: item.path,
    body: item.body,
    headers: item.headers,
    idempotencyKey: item.idempotencyKey,
    auth: true,
    retry: false,
    parse: ignoreResponse,
  });
}

export const requestQueue = {
  /** Persists a request for later replay. Deduped by idempotency key. */
  enqueue(input: QueuedRequestInput): QueuedRequest {
    const queue = loadQueue();
    const idempotencyKey = input.idempotencyKey ?? apiClient.newIdempotencyKey();
    const existing = queue.find((item) => item.idempotencyKey === idempotencyKey && item.status === 'pending');

    if (existing !== undefined) {
      return existing;
    }

    const item: QueuedRequest = {
      id: `req_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      kind: input.kind,
      method: input.method,
      path: input.path,
      body: input.body,
      headers: input.headers,
      idempotencyKey,
      createdAt: Date.now(),
      retryCount: 0,
      status: 'pending',
    };

    queue.push(item);
    saveQueue(queue);

    return item;
  },

  getQueuedRequests(): QueuedRequest[] {
    return loadQueue();
  },

  getPendingRequests(): QueuedRequest[] {
    return loadQueue().filter((item) => item.status === 'pending');
  },

  remove(id: string): void {
    removeById(id);
  },

  clear(): void {
    saveQueue([]);
  },

  /**
   * Replays pending requests in order.
   *
   * Stops early on a transient failure (offline / network / timeout / 5xx) so
   * the queue survives for the next connectivity window; permanent failures are
   * retried up to `MAX_RETRIES` before being marked `failed`.
   */
  async processPendingRequests(
    executor?: (item: QueuedRequest) => Promise<void>,
  ): Promise<RequestQueueResult> {
    const run = executor ?? defaultExecutor;
    const pending = loadQueue().filter((item) => item.status === 'pending');

    const result: RequestQueueResult = {
      processed: 0,
      succeeded: 0,
      failed: 0,
      remaining: pending.length,
    };

    for (const item of pending) {
      result.processed++;

      try {
        await run(item);
        removeById(item.id);
        result.succeeded++;
        result.remaining--;
      } catch (error: unknown) {
        if (isTransientApiError(error) || (error instanceof ApiError && error.code === 'offline')) {
          // Connectivity window closed — reschedule the rest.
          break;
        }

        result.failed++;
        result.remaining--;

        if (item.retryCount + 1 >= MAX_RETRIES) {
          updateItem(item.id, { status: 'failed', lastError: messageOf(error), retryCount: item.retryCount + 1 });
        } else {
          updateItem(item.id, { retryCount: item.retryCount + 1, lastError: messageOf(error) });
        }
      }
    }

    return result;
  },

  /** Subscribe to queue changes. Returns an unsubscribe function. */
  subscribe(listener: () => void): () => void {
    return subscribeToStorage(StorageKeys.queueRequests, listener);
  },
};
