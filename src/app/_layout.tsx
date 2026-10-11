import '@/polyfills';
import { NavigationBar } from 'expo-navigation-bar';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { BrandSplashOverlay } from '@/design/brand/BrandSplash';
import { AssistantOverlay } from '@/features/assistant';
import { AppLockGate } from '@/features/onboarding/components/AppLockGate';
import { useOnboardingCompleted } from '@/features/onboarding/hooks/useOnboardingCompleted';
import { configureNotificationHandler } from '@/services/notifications/expoNotifications';
import { NotificationProvider } from '@/shared/providers/NotificationProvider';
import { PushNotificationsProvider } from '@/shared/providers/PushNotificationsProvider';

SplashScreen.preventAutoHideAsync();

configureNotificationHandler();

export default function RootLayout() {
  const isOnboarded = useOnboardingCompleted();

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={DarkTheme}>
        <NotificationProvider>
          <BrandSplashOverlay />
          <AssistantOverlay />
          {/* System bars unconditionally light (white text/icons) on dark #1A1A1A background */}
          <StatusBar style="light" />
          <NavigationBar style="light" />
          <PushNotificationsProvider>
            <AppLockGate>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Protected guard={!isOnboarded}>
                  <Stack.Screen name="(auth)" />
                </Stack.Protected>
                <Stack.Protected guard={isOnboarded}>
                  <Stack.Screen name="(app)" />
                </Stack.Protected>
              </Stack>
            </AppLockGate>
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
