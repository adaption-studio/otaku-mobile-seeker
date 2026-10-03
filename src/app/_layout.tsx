import { NavigationBar } from 'expo-navigation-bar';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Platform, useColorScheme } from 'react-native';

import '@/design/theme';
import { BrandSplashOverlay } from '@/design/brand/BrandSplash';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <BrandSplashOverlay />
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="auto" />
      {/* Android only. Under edge-to-edge only the button style is settable; the
          bar itself is transparent and drawn behind app content. */}
      {Platform.OS === 'android' && <NavigationBar style={isDark ? 'light' : 'dark'} />}
    </ThemeProvider>
  );
}
