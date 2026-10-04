import { NavigationBar } from 'expo-navigation-bar';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import '@/global.css';
import { BrandSplashOverlay } from '@/design/brand/BrandSplash';
import { AppLockGate } from '@/features/onboarding/components/AppLockGate';
import { useOnboardingCompleted } from '@/features/onboarding/hooks/useOnboardingCompleted';
import { configureNotificationHandler } from '@/services/notifications/expoNotifications';
import { NotificationProvider } from '@/shared/providers/NotificationProvider';
import { PushNotificationsProvider } from '@/shared/providers/PushNotificationsProvider';

SplashScreen.preventAutoHideAsync();

configureNotificationHandler();

export default function RootLayout() {
  const isDark = useColorScheme() === 'dark';
  const isOnboarded = useOnboardingCompleted();

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
        <NotificationProvider>
          <BrandSplashOverlay />
          {/* System bars mount before the navigator so per-screen components win. */}
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <NavigationBar style={isDark ? 'light' : 'dark'} />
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
