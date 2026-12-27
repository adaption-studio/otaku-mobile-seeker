import '@/polyfills';
import { NavigationBar } from 'expo-navigation-bar';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { BrandSplashOverlay } from '@/design/brand/BrandSplash';
import { palette } from '@/design/foundations/colors';
import { AssistantOverlay } from '@/features/assistant';
import { useSession } from '@/features/auth';
import { InAppCameraModal } from '@/features/chat/components/InAppCameraModal';
import { WalletConnectCoordinator } from '@/features/dapp';
import { InternetIssueWarning } from '@/features/network';
import { AppLockGate } from '@/features/onboarding/components/AppLockGate';
import { onboardingRepository } from '@/features/onboarding/data/onboardingRepository';
import { useOnboardingCompleted } from '@/features/onboarding/hooks/useOnboardingCompleted';
import { ensureOverlayVoiceKeyProvisioned } from '@/services/assistant/overlayVoiceKeySync';
import { refreshSessionWithQueue } from '@/services/auth/sessionRefresh';
import { sessionStore } from '@/services/auth/sessionStore';
import { configureNotificationHandler } from '@/services/notifications/expoNotifications';
import { startOfflineQueueRunner } from '@/services/queue/offlineQueueRunner';
import { seekerConnectService } from '@/services/seeker';
import {
  useActiveWalletAddress,
  walletAccountService,
} from '@/services/wallet/walletAccountService';
import { NotificationProvider } from '@/shared/providers/NotificationProvider';
import { PreferencesProvider } from '@/shared/providers/PreferencesProvider';
import { PushNotificationsProvider } from '@/shared/providers/PushNotificationsProvider';
import { WalletRealtimeProvider } from '@/shared/providers/WalletRealtimeProvider';
import { WidgetSyncProvider } from '@/shared/providers/WidgetSyncProvider';

SplashScreen.preventAutoHideAsync();

configureNotificationHandler();

export default function RootLayout() {
  const isOnboarded = useOnboardingCompleted();
  const activeWalletAddress = useActiveWalletAddress();
  const { isAuthenticated, isReady } = useSession();
  const sessionAttemptedRef = useRef(false);
  const [appReady, setAppReady] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(() => !onboardingRepository.isLockEnabled());

  const handleVaultUnlocked = useCallback(() => {
    sessionAttemptedRef.current = false;
    setIsUnlocked(true);
  }, []);

  useEffect(() => {
    // Wait until SecureStore session is loaded, onboarding is complete, and the
    // wallet vault is unlocked (so Ed25519 challenge signing is possible).
    if (!isReady || !isOnboarded || !isUnlocked) {
      return;
    }

    if (isAuthenticated) {
      // Returning user with a persisted session whose access token expired while
      // the app was closed: proactively rotate via refresh token (or SIWS fallback),
      // then silently seal the scoped AndroidKeyStore overlay Voice API key.
      const syncOverlayKey = () => {
        if (activeWalletAddress) {
          void ensureOverlayVoiceKeyProvisioned(activeWalletAddress);
        }
      };

      if (sessionStore.isAccessTokenExpired()) {
        void refreshSessionWithQueue()
          .then(syncOverlayKey)
          .catch((cause: unknown) => {
            console.warn('[RootLayout] Proactive session refresh failed:', cause);
          });
      } else {
        syncOverlayKey();
      }

      return;
    }

    if (sessionAttemptedRef.current) {
      return;
    }

    sessionAttemptedRef.current = true;

    // Route initial post-signup registration through the single-flight refresh queue
    // so concurrent authenticated API calls on mount await this exact promise instead of 401-racing.
    void (async () => {
      if (walletAccountService.isSeekerConnectMode()) {
        await seekerConnectService.restoreAuthorization();
      }

      await refreshSessionWithQueue();

      const addr = walletAccountService.getActiveAddress();

      if (addr) {
        void ensureOverlayVoiceKeyProvisioned(addr);
      }
    })().catch((cause) => {
      sessionAttemptedRef.current = false;
      console.warn('[RootLayout] Failed to establish wallet session:', cause);
    });
  }, [isReady, isOnboarded, isUnlocked, isAuthenticated, activeWalletAddress]);

  useEffect(() => {
    // Re-check overlay voice key whenever an already signed-in user returns to the app
    // (handles key rotation within the 14-day buffer or recovery after OS Keystore reset).
    if (!isReady || !isOnboarded || !isUnlocked || !isAuthenticated || !activeWalletAddress) {
      return;
    }

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void ensureOverlayVoiceKeyProvisioned(activeWalletAddress);
      }
    });

    return () => {
      sub.remove();
    };
  }, [isReady, isOnboarded, isUnlocked, isAuthenticated, activeWalletAddress]);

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
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
        <ThemeProvider value={DarkTheme}>
        <NotificationProvider>
          <PreferencesProvider isAuthenticated={isAuthenticated} isOnboarded={isOnboarded}>
            <BrandSplashOverlay isReady={appReady} />
            <AssistantOverlay />
            <InAppCameraModal />
            <InternetIssueWarning />
            {/* System bars unconditionally light (white text/icons) on dark #1A1A1A background */}
            <StatusBar style="light" />
            <NavigationBar style="light" />
            <PushNotificationsProvider>
              <WalletRealtimeProvider>
                <WidgetSyncProvider isAuthenticated={isAuthenticated} isOnboarded={isOnboarded}>
                  <WalletConnectCoordinator isOnboarded={isOnboarded} />
                  <AppLockGate onReady={handleAppReady} onUnlocked={handleVaultUnlocked}>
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
                </WidgetSyncProvider>
              </WalletRealtimeProvider>
            </PushNotificationsProvider>
          </PreferencesProvider>
        </NotificationProvider>
      </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.ink,
  },
});
