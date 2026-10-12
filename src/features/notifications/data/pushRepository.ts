import { ApiError, isTransientApiError } from '@/services/api/apiError';
import { Endpoints } from '@/services/api/endpoints';
import {
  registerPushToken,
  unregisterPushToken,
  type PushPlatform,
  type PushRegistration,
  type PushUnregistration,
} from '@/services/notifications/pushApi';
import { requestQueue } from '@/services/queue/requestQueue';

export type PushSyncOutcome<T> = { status: 'synced'; result: T } | { status: 'queued' };

function isOfflineRetryable(cause: unknown): boolean {
  return isTransientApiError(cause) || (cause instanceof ApiError && cause.code === 'offline');
}

/**
 * Push-token repository.
 *
 * Sends the device token to the backend when online; when offline (or on a
 * transient failure) the mutation is queued for seamless replay on reconnect.
 */
export const pushRepository = {
  async register(pushToken: string, platform: PushPlatform = 'expo'): Promise<PushSyncOutcome<PushRegistration>> {
    try {
      const result = await registerPushToken(pushToken, platform);

      return { status: 'synced', result };
    } catch (cause: unknown) {
      if (isOfflineRetryable(cause)) {
        requestQueue.enqueue({
          kind: 'push.register',
          method: 'POST',
          path: Endpoints.push.register,
          body: { pushToken, platform },
        });

        return { status: 'queued' };
      }

      throw cause;
    }
  },

  async unregister(pushToken: string): Promise<PushSyncOutcome<PushUnregistration>> {
    try {
      const result = await unregisterPushToken(pushToken);

      return { status: 'synced', result };
    } catch (cause: unknown) {
      if (isOfflineRetryable(cause)) {
        requestQueue.enqueue({
          kind: 'push.unregister',
          method: 'POST',
          path: Endpoints.push.unregister,
          body: { pushToken },
        });

        return { status: 'queued' };
      }

      throw cause;
    }
  },
};
