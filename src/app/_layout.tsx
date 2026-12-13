import '@/polyfills';
import { NavigationBar } from 'expo-navigation-bar';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { BrandSplashOverlay } from '@/design/brand/BrandSplash';
import { palette } from '@/design/foundations/colors';
import { AssistantOverlay } from '@/features/assistant';
import { useSession } from '@/features/auth';
import { WalletConnectCoordinator } from '@/features/dapp';
import { InternetIssueWarning } from '@/features/network';
import { AppLockGate } from '@/features/onboarding/components/AppLockGate';
import { useOnboardingCompleted } from '@/features/onboarding/hooks/useOnboardingCompleted';
import { configureNotificationHandler } from '@/services/notifications/expoNotifications';
import { startOfflineQueueRunner } from '@/services/queue/offlineQueueRunner';
import { NotificationProvider } from '@/shared/providers/NotificationProvider';
import { PushNotificationsProvider } from '@/shared/providers/PushNotificationsProvider';
import { WalletRealtimeProvider } from '@/shared/providers/WalletRealtimeProvider';

SplashScreen.preventAutoHideAsync();

configureNotificationHandler();

export default function RootLayout() {
  const isOnboarded = useOnboardingCompleted();
  const { isAuthenticated, isReady, signIn } = useSession();
  const sessionAttemptedRef = useRef(false);
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    // Register/sign-in the wallet with the backend once onboarded. The backend
    // mints the user's username/display profile, which the home header reads.
    // Wait for the persisted session to load first, so a returning user with a
    // valid session is NOT re-registered (and the cached profile is reused).
    if (!isReady || !isOnboarded || isAuthenticated || sessionAttemptedRef.current) {
      return;
    }

    sessionAttemptedRef.current = true;

    // `register` is find-or-create on the backend (idempotent), so it works for
    // both first-run and returning wallets in a single round trip.
    void signIn({ isNewUser: true }).catch((cause: unknown) => {
      sessionAttemptedRef.current = false;
      console.warn('[RootLayout] Failed to establish wallet session:', cause);
    });
  }, [isReady, isOnboarded, isAuthenticated, signIn]);

  useEffect(() => {
    // Safety fallback: ensure splash always dismisses within 1.5s max if onLayout didn't trigger
    const timeout = setTimeout(() => {
      setAppReady(true);
    }, 1500);

    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    // Replay any offline mutations queued in a previous session, and keep
    // flushing whenever connectivity returns.
    const stopOfflineQueue = startOfflineQueueRunner();

    return stopOfflineQueue;
  }, []);

  const handleAppReady = useCallback(() => {
    setAppReady(true);
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={DarkTheme}>
        <NotificationProvider>
          <BrandSplashOverlay isReady={appReady} />
          <AssistantOverlay />
          <InternetIssueWarning />
          {/* System bars unconditionally light (white text/icons) on dark #1A1A1A background */}
          <StatusBar style="light" />
          <NavigationBar style="light" />
          <PushNotificationsProvider>
            <WalletRealtimeProvider>
              <WalletConnectCoordinator isOnboarded={isOnboarded} />
              <AppLockGate onReady={handleAppReady}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: palette.ink },
                  }}
                >
                  <Stack.Protected guard={!isOnboarded}>
                    <Stack.Screen name="(auth)" />
                  </Stack.Protected>
                  <Stack.Protected guard={isOnboarded}>
                    <Stack.Screen name="(app)" />
                  </Stack.Protected>
                </Stack>
              </AppLockGate>
            </WalletRealtimeProvider>
          </PushNotificationsProvider>
        </NotificationProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
