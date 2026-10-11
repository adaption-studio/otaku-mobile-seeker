import * as Notifications from 'expo-notifications';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { registerForPushToken } from '@/services/notifications/expoNotifications';
import { registerPushToken } from '@/services/notifications/pushApi';

type PushNotificationsContextValue = {
  expoPushToken: string | null;
  requestPermission: () => Promise<string | null>;
};

const PushNotificationsContext = createContext<PushNotificationsContextValue | null>(null);

type PushNotificationsProviderProps = {
  children: ReactNode;
  /** Wallet auth access token. When present, the push token is synced to the backend. */
  accessToken?: string | null;
};

/**
 * Owns the Expo push token and notification listeners. Silently refreshes the
 * token on launch; `requestPermission()` is used from onboarding to prompt.
 * Registers the token with the backend once an `accessToken` is available.
 */
export function PushNotificationsProvider({
  children,
  accessToken = null,
}: PushNotificationsProviderProps) {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const registeredTokenRef = useRef<string | null>(null);
  const receivedRef = useRef<Notifications.EventSubscription | null>(null);
  const responseRef = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    let isMounted = true;
    let cancel = () => {};

    const syncToken = () => {
      registerForPushToken(false).then((token) => {
        if (isMounted && token !== null) {
          setExpoPushToken(token);
        }
      });
    };

    if (typeof requestIdleCallback !== 'undefined') {
      const id = requestIdleCallback(syncToken);

      cancel = () => {
        if (typeof cancelIdleCallback !== 'undefined') {
          cancelIdleCallback(id);
        }
      };
    } else {
      const id = setTimeout(syncToken, 100);

      cancel = () => {
        clearTimeout(id);
      };
    }

    receivedRef.current = Notifications.addNotificationReceivedListener(() => {});
    // TODO(notifications): route on tap using response.notification.request.content.data
    // (via expo-router) once there are destination screens.
    responseRef.current = Notifications.addNotificationResponseReceivedListener(() => {});

    return () => {
      isMounted = false;

      cancel();

      receivedRef.current?.remove();
      responseRef.current?.remove();
    };
  }, []);

  const requestPermission = useCallback(async () => {
    const token = await registerForPushToken(true);

    if (token !== null) {
      setExpoPushToken(token);
    }

    return token;
  }, []);

  useEffect(() => {
    if (accessToken === null || expoPushToken === null) {
      return;
    }

    if (registeredTokenRef.current === expoPushToken) {
      return;
    }

    registerPushToken(expoPushToken, accessToken)
      .then(() => {
        registeredTokenRef.current = expoPushToken;
      })
      .catch(() => {});
  }, [accessToken, expoPushToken]);

  const value = useMemo(
    () => ({ expoPushToken, requestPermission }),
    [expoPushToken, requestPermission],
  );

  return (
    <PushNotificationsContext.Provider value={value}>
      {children}
    </PushNotificationsContext.Provider>
  );
}

export function usePushNotifications() {
  const context = useContext(PushNotificationsContext);

  if (context === null) {
    throw new Error('usePushNotifications must be used within PushNotificationsProvider');
  }

  return context;
}
