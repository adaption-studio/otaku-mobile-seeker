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

import { useSession } from '@/features/auth';
import { usePushRegistration } from '@/features/notifications';
import { registerForPushToken } from '@/services/notifications/expoNotifications';

type PushNotificationsContextValue = {
  expoPushToken: string | null;
  requestPermission: () => Promise<string | null>;
};

const PushNotificationsContext = createContext<PushNotificationsContextValue | null>(null);

type PushNotificationsProviderProps = {
  children: ReactNode;
};

/**
 * Owns the Expo push token and notification listeners. Silently refreshes the
 * token on launch; `requestPermission()` is used from onboarding to prompt.
 * Backend registration is delegated to the notifications feature, which queues
 * the call when the device is offline.
 */
export function PushNotificationsProvider({ children }: PushNotificationsProviderProps) {
  const { accessToken } = useSession();
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const receivedRef = useRef<Notifications.EventSubscription | null>(null);
  const responseRef = useRef<Notifications.EventSubscription | null>(null);

  usePushRegistration({ accessToken, expoPushToken });

  useEffect(() => {
    let isMounted = true;
    let cancel = () => {};

    const syncToken = () => {
      registerForPushToken(false)
        .then((token) => {
          if (isMounted && token !== null) {
            setExpoPushToken(token);
          }
        })
        .catch((cause: unknown) => {
          console.error('[PushNotifications] Failed to refresh push token:', cause);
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
