import { Ionicons } from '@expo/vector-icons';
import type WebView from '@metamask/react-native-webview';
import type { WebViewMessageEvent, WebViewNavigation } from '@metamask/react-native-webview';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { dappRequestStore, type DappRequestMethod, type DappRequestParams } from '@/shared/dapp/dappRequestStore';
import { DappBrowser } from '../components/DappBrowser';

const DEFAULT_URL = 'https://jup.ag';

export const BrowserScreen = memo(function BrowserScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ url?: string }>();

  const initialUrl = useMemo(() => {
    if (params.url) {
      return params.url.startsWith('http') ? params.url : `https://${params.url}`;
    }

    return DEFAULT_URL;
  }, [params.url]);

  const webViewRef = useRef<WebView | null>(null);
  const [currentUrl, setCurrentUrl] = useState(initialUrl);
  const [inputUrl, setInputUrl] = useState(initialUrl);
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const progressAnim = useSharedValue(0);

  const displayDomain = useMemo(() => {
    try {
      const parsed = new URL(currentUrl);

      return parsed.hostname.replace(/^www\./, '');
    } catch (err: unknown) {
      console.warn(
        '[BrowserScreen] Failed to parse URL for display domain:',
        err instanceof Error ? err.message : String(err)
      );

      return currentUrl;
    }
  }, [currentUrl]);

  const isHttps = useMemo(() => {
    return currentUrl.startsWith('https://');
  }, [currentUrl]);

  const handleNavChange = useCallback((navState: WebViewNavigation) => {
    setCanGoBack(navState.canGoBack);
    setCanGoForward(navState.canGoForward);

    if (navState.url && navState.url !== 'about:blank') {
      setCurrentUrl(navState.url);

      if (!isEditingUrl) {
        setInputUrl(navState.url);
      }
    }
  }, [isEditingUrl]);

  const handleLoadStart = useCallback(() => {
    setIsLoading(true);
    progressAnim.value = 0.1;
  }, [progressAnim]);

  const handleLoadEnd = useCallback(() => {
    setIsLoading(false);
    progressAnim.value = withTiming(1, { duration: 200 }, () => {
      progressAnim.value = 0;
    });
  }, [progressAnim]);

  const handleProgress = useCallback((progress: number) => {
    progressAnim.value = progress;
  }, [progressAnim]);

  const handleSubmitUrl = useCallback(() => {
    Keyboard.dismiss();
    setIsEditingUrl(false);

    let trimmed = inputUrl.trim();

    if (!trimmed) {
      trimmed = DEFAULT_URL;
    } else if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      if (trimmed.includes('.') && !trimmed.includes(' ')) {
        trimmed = `https://${trimmed}`;
      } else {
        trimmed = `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`;
      }
    }

    setInputUrl(trimmed);
    setCurrentUrl(trimmed);
  }, [inputUrl]);

  const handleReload = useCallback(() => {
    if (isLoading) {
      webViewRef.current?.stopLoading();
      setIsLoading(false);
    } else {
      webViewRef.current?.reload();
    }
  }, [isLoading]);

  const handleGoBack = useCallback(() => {
    if (canGoBack) {
      webViewRef.current?.goBack();
    }
  }, [canGoBack]);

  const handleGoForward = useCallback(() => {
    if (canGoForward) {
      webViewRef.current?.goForward();
    }
  }, [canGoForward]);

  const handleShare = useCallback(async () => {
    try {
      await Share.share({
        url: currentUrl,
        message: currentUrl,
      });
    } catch (err: unknown) {
      console.warn(
        '[BrowserScreen] Share invocation failed:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }, [currentUrl]);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    const rawData = event.nativeEvent.data;
    const originUrl = event.nativeEvent.url;

    try {
      // SAFETY: `rawData` is the JSON envelope emitted by the injected provider.
      const message = JSON.parse(rawData) as { type?: string; id?: number; method?: DappRequestMethod; params?: DappRequestParams };

      if (message.type !== 'SOLANA_RPC_REQUEST' || message.id === undefined || message.method === undefined) {
        return;
      }

      const originDomain = new URL(originUrl).hostname;

      if (message.method === 'disconnect') {
        dappRequestStore.resolve(message.id, 'disconnect', 'disconnected');

        return;
      }

      dappRequestStore.add({
        id: message.id,
        origin: originDomain,
        method: message.method,
        params: message.params ?? {},
        createdAt: Date.now(),
      });

      if (message.method === 'connect') {
        // SAFETY: Dynamic dApp routes pending typed generation in router.d.ts
        router.push({
          pathname: '/dapp/connect' as never,
          params: { domain: originDomain, requestId: String(message.id), url: originUrl },
        });

        return;
      }

      // SAFETY: Dynamic dApp routes pending typed generation in router.d.ts
      router.push({
        pathname: '/dapp/sign' as never,
        params: {
          domain: originDomain,
          requestId: String(message.id),
          method: message.method,
          payload: JSON.stringify(message.params ?? {}),
        },
      });
    } catch (err) {
      console.warn('[BrowserScreen] Received unparseable message:', err);
    }
  }, []);

  // Forward approval outcomes from the modals back into the WebView provider.
  useEffect(() => {
    const unsubscribe = dappRequestStore.subscribe((response) => {
      const script = `window.__otakuRpcResponse(${JSON.stringify(response)}); true;`;

      webViewRef.current?.injectJavaScript(script);
    });

    return unsubscribe;
  }, []);

  const progressBarStyle = useAnimatedStyle(() => {
    return {
      width: `${Math.min(100, progressAnim.value * 100)}%`,
      opacity: progressAnim.value > 0 && progressAnim.value < 1 ? 1 : 0,
    };
  });

  return (
    <AppScreen style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Top Address & Navigation Bar */}
      <View style={styles.headerBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close browser"
          style={styles.headerIconBtn}
          onPress={() => router.back()}
        >
          <Ionicons name="close" size={22} color={palette.sand} />
        </Pressable>

        <View style={styles.urlInputContainer}>
          {isEditingUrl ? (
            <TextInput
              style={styles.urlInput}
              value={inputUrl}
              onChangeText={setInputUrl}
              autoFocus
              selectTextOnFocus
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              onSubmitEditing={handleSubmitUrl}
              onBlur={() => setIsEditingUrl(false)}
            />
          ) : (
            <Pressable
              style={styles.domainPill}
              onPress={() => {
                setInputUrl(currentUrl);
                setIsEditingUrl(true);
              }}
            >
              <Ionicons
                name={isHttps ? 'lock-closed' : 'lock-open-outline'}
                size={14}
                color={isHttps ? '#4ADE80' : '#E53935'}
              />
              <Text style={styles.domainText} numberOfLines={1}>
                {displayDomain}
              </Text>
            </Pressable>
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isLoading ? 'Stop loading' : 'Reload page'}
          style={styles.headerIconBtn}
          onPress={handleReload}
        >
          <Ionicons
            name={isLoading ? 'close-outline' : 'reload-outline'}
            size={20}
            color={palette.sand}
          />
        </Pressable>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressBar, progressBarStyle]} />
      </View>

      {/* Hardware-Accelerated WebView */}
      <View style={styles.viewport}>
        <DappBrowser
          ref={webViewRef}
          url={currentUrl}
          onLoadStart={handleLoadStart}
          onLoadEnd={handleLoadEnd}
          onLoadProgress={handleProgress}
          onNavigationStateChange={handleNavChange}
          onMessage={handleMessage}
        />
      </View>

      {/* Bottom Browser Toolbar */}
      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={[styles.toolBtn, !canGoBack && styles.toolBtnDisabled]}
          onPress={handleGoBack}
          disabled={!canGoBack}
        >
          <Ionicons
            name="chevron-back"
            size={22}
            color={canGoBack ? palette.sand : 'rgba(255, 250, 242, 0.25)'}
          />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go forward"
          style={[styles.toolBtn, !canGoForward && styles.toolBtnDisabled]}
          onPress={handleGoForward}
          disabled={!canGoForward}
        >
          <Ionicons
            name="chevron-forward"
            size={22}
            color={canGoForward ? palette.sand : 'rgba(255, 250, 242, 0.25)'}
          />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Home"
          style={styles.toolBtn}
          onPress={() => {
            setCurrentUrl(DEFAULT_URL);
            setInputUrl(DEFAULT_URL);
          }}
        >
          <Ionicons name="home-outline" size={20} color={palette.sand} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share page"
          style={styles.toolBtn}
          onPress={handleShare}
        >
          <Ionicons name="share-outline" size={20} color={palette.sand} />
        </Pressable>
      </View>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#161616',
  },
  headerBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 250, 242, 0.08)',
    backgroundColor: '#1A1A1A',
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 18,
  },
  urlInputContainer: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 250, 242, 0.06)',
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  urlInput: {
    color: palette.sand,
    fontFamily: Fonts.regular,
    fontSize: 14,
    padding: 0,
  },
  domainPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  domainText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  progressTrack: {
    height: 2,
    width: '100%',
    backgroundColor: 'transparent',
  },
  progressBar: {
    height: 2,
    backgroundColor: '#E53935',
  },
  viewport: {
    flex: 1,
    backgroundColor: '#121212',
  },
  toolbar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 250, 242, 0.08)',
    backgroundColor: '#1A1A1A',
  },
  toolBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  toolBtnDisabled: {
    opacity: 0.5,
  },
});
