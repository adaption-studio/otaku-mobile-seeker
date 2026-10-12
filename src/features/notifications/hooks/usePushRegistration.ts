import { useCallback, useEffect, useRef } from 'react';

import type { PushUnregistration } from '@/services/notifications/pushApi';

import type { PushSyncOutcome } from '../data/pushRepository';
import { pushRepository } from '../data/pushRepository';

export type UsePushRegistrationParams = {
  /** Wallet session access token. Registration is skipped while null. */
  accessToken: string | null;
  /** Expo push token for this device. */
  expoPushToken: string | null;
};

export type UsePushRegistrationReturn = {
  unregister: (pushToken: string) => Promise<PushSyncOutcome<PushUnregistration>>;
};

/**
 * Keeps the backend push-token registration in sync with the current session.
 * Registers once per device token when a session is present; the repository
 * transparently queues the call when offline.
 */
export function usePushRegistration({
  accessToken,
  expoPushToken,
}: UsePushRegistrationParams): UsePushRegistrationReturn {
  const registeredRef = useRef<string | null>(null);

  useEffect(() => {
    if (accessToken === null || expoPushToken === null) {
      return;
    }

    if (registeredRef.current === expoPushToken) {
      return;
    }

    let cancelled = false;

    pushRepository
      .register(expoPushToken)
      .then(() => {
        if (!cancelled) {
          registeredRef.current = expoPushToken;
        }
      })
      .catch((cause: unknown) => {
        console.error('[usePushRegistration] Failed to register token:', cause);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, expoPushToken]);

  const unregister = useCallback((pushToken: string) => pushRepository.unregister(pushToken), []);

  return { unregister };
}
