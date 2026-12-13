import { Ionicons } from '@expo/vector-icons';
import type WebView from '@metamask/react-native-webview';
import type { WebViewMessageEvent, WebViewNavigation } from '@metamask/react-native-webview';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { dappPermissionsService, parseTrustedDappOrigin } from '@/services/dapp';
import { vaultService } from '@/services/vault';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import {
  dappRequestStore,
  type DappRequestMethod,
  type DappRequestParams,
  type DappResponse,
} from '@/shared/dapp/dappRequestStore';
import { DappBrowser } from '../components/DappBrowser';
import { TabSwitcher } from '../components/TabSwitcher';
import { createBrowserTab, domainOf, normalizeBrowserInput, type BrowserTab } from '../domain/browserTabs';

const DEFAULT_URL = 'https://jup.ag';

type PendingWebViewRpcRoute = {
  webViewRpcId: number;
  expectedOrigin: string;
};

function injectRpcResponseSafely(webView: WebView | null, payload: DappResponse): void {
  if (!webView) {
    return;
  }

  const serialized = JSON.stringify(payload)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  webView.injectJavaScript(`window.__otakuRpcResponse(${serialized}); true;`);
}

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
  const pendingWebViewRoutesRef = useRef<Map<number, PendingWebViewRpcRoute>>(new Map());
  const currentUrlRef = useRef(initialUrl);
  const [tabs, setTabs] = useState<BrowserTab[]>(() => [createBrowserTab(initialUrl)]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]?.id ?? '');
  const [inputUrl, setInputUrl] = useState(initialUrl);
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const progressAnim = useSharedValue(0);

  const activeTab = useMemo(
    () => tabs.find((tab) => tab.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId],
  );

  const currentUrl = activeTab?.url ?? DEFAULT_URL;
  currentUrlRef.current = currentUrl;

  const displayDomain = useMemo(() => domainOf(currentUrl), [currentUrl]);
  const isHttps = useMemo(() => currentUrl.startsWith('https://'), [currentUrl]);

  const updateActiveTab = useCallback(
    (patch: Partial<Pick<BrowserTab, 'url' | 'title'>>) => {
      setTabs((prev) =>
        prev.map((tab) => (tab.id === activeTabId ? { ...tab, ...patch } : tab)),
      );
    },
    [activeTabId],
  );

  const handleNavChange = useCallback(
    (navState: WebViewNavigation) => {
      setCanGoBack(navState.canGoBack);
      setCanGoForward(navState.canGoForward);

      if (navState.url && navState.url !== 'about:blank') {
        updateActiveTab({ url: navState.url, title: navState.title || domainOf(navState.url) });

        if (!isEditingUrl) {
          setInputUrl(navState.url);
        }
      }
    },
    [isEditingUrl, updateActiveTab],
  );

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

  const handleProgress = useCallback(
    (progress: number) => {
      progressAnim.value = progress;
    },
    [progressAnim],
  );

  const handleSubmitUrl = useCallback(() => {
    Keyboard.dismiss();
    setIsEditingUrl(false);

    const nextUrl = normalizeBrowserInput(inputUrl, DEFAULT_URL);

    setInputUrl(nextUrl);
    updateActiveTab({ url: nextUrl });
  }, [inputUrl, updateActiveTab]);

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
      await Share.share({ url: currentUrl, message: currentUrl });
    } catch (err: unknown) {
      console.warn('[BrowserScreen] Share invocation failed:', err instanceof Error ? err.message : String(err));
    }
  }, [currentUrl]);

  const addTab = useCallback(() => {
    const tab = createBrowserTab(DEFAULT_URL);

    setTabs((prev) => [...prev, tab]);
    setActiveTabId(tab.id);
    setInputUrl(DEFAULT_URL);
    setCanGoBack(false);
    setCanGoForward(false);
    setIsSwitcherOpen(false);
  }, []);

  const selectTab = useCallback(
    (id: string) => {
      const tab = tabs.find((candidate) => candidate.id === id);

      if (tab) {
        setActiveTabId(id);
        setInputUrl(tab.url);
        setCanGoBack(false);
        setCanGoForward(false);
        setIsSwitcherOpen(false);
      }
    },
    [tabs],
  );

  const closeTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        const remaining = prev.filter((tab) => tab.id !== id);

        if (remaining.length === 0) {
          router.back();

          return prev;
        }

        if (id === activeTabId) {
          const nextActive = remaining[remaining.length - 1]!;

          setActiveTabId(nextActive.id);
          setInputUrl(nextActive.url);
        }

        return remaining;
      });
    },
    [activeTabId],
  );

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    const rawData = event.nativeEvent.data;
    const originUrl = event.nativeEvent.url;

    const processRpc = async () => {
      let webViewRpcId: number | undefined;
      let parsedMethod: DappRequestMethod | undefined;

      try {
        // SAFETY: `rawData` is the JSON envelope emitted by the injected provider; validated below.
        const message = JSON.parse(rawData) as {
          type?: string;
          id?: number;
          method?: DappRequestMethod;
          params?: DappRequestParams;
        };

        if (
          message.type !== 'SOLANA_RPC_REQUEST' ||
          message.id === undefined ||
          message.method === undefined
        ) {
          return;
        }

        webViewRpcId = message.id;
        parsedMethod = message.method;
        const rpcParams = message.params ?? {};

        const trustedOrigin = parseTrustedDappOrigin(originUrl);

        if (trustedOrigin === null) {
          injectRpcResponseSafely(webViewRef.current, {
            id: webViewRpcId,
            transport: 'webview',
            method: parsedMethod,
            error: { message: 'Wallet connections require a secure HTTPS origin.' },
          });

          return;
        }

        if (parsedMethod === 'disconnect') {
          await dappPermissionsService.revokePermission(trustedOrigin.origin);
          injectRpcResponseSafely(webViewRef.current, {
            id: webViewRpcId,
            transport: 'webview',
            method: 'disconnect',
            result: 'disconnected',
          });

          return;
        }

        const activeAddress = walletAccountService.getActiveAddress();

        if (vaultService.isLocked() || !activeAddress) {
          injectRpcResponseSafely(webViewRef.current, {
            id: webViewRpcId,
            transport: 'webview',
            method: parsedMethod,
            error: { message: 'Wallet is locked.' },
          });

          return;
        }

        const alreadyPermitted = await dappPermissionsService.hasPermission(
          trustedOrigin.origin,
          activeAddress
        );

        if (parsedMethod === 'connect') {
          if (alreadyPermitted) {
            await dappPermissionsService.touchPermission(trustedOrigin.origin);
            injectRpcResponseSafely(webViewRef.current, {
              id: webViewRpcId,
              transport: 'webview',
              method: 'connect',
              result: { publicKey: activeAddress },
            });

            return;
          }

          if (rpcParams.onlyIfTrusted === true) {
            injectRpcResponseSafely(webViewRef.current, {
              id: webViewRpcId,
              transport: 'webview',
              method: 'connect',
              error: { message: 'Origin is not trusted for silent connection.' },
            });

            return;
          }
        } else if (parsedMethod !== 'signIn' && !alreadyPermitted) {
          injectRpcResponseSafely(webViewRef.current, {
            id: webViewRpcId,
            transport: 'webview',
            method: parsedMethod,
            error: { message: 'Unauthorized: connect wallet before requesting signatures.' },
          });

          return;
        }

        if (dappRequestStore.hasPendingRequests()) {
          injectRpcResponseSafely(webViewRef.current, {
            id: webViewRpcId,
            transport: 'webview',
            method: parsedMethod,
            error: { message: 'Another wallet approval request is already open.' },
          });

          return;
        }

        const storeRequestId = dappRequestStore.nextRequestId();
        pendingWebViewRoutesRef.current.set(storeRequestId, {
          webViewRpcId,
          expectedOrigin: trustedOrigin.origin,
        });

        dappRequestStore.add({
          id: storeRequestId,
          origin: trustedOrigin.hostname,
          originUrl,
          transport: 'webview',
          verifyInfo: {
            isLocallyVerifiedHttpsOrigin: true,
            claimedOriginUrl: originUrl,
          },
          method: parsedMethod,
          params: rpcParams,
          createdAt: Date.now(),
        });

        if (parsedMethod === 'connect') {
          // SAFETY: Dynamic dApp routes pending typed generation in router.d.ts
          router.push({
            pathname: '/dapp/connect' as never,
            params: {
              domain: trustedOrigin.hostname,
              requestId: String(storeRequestId),
              url: originUrl,
            },
          });

          return;
        }

        // SAFETY: Dynamic dApp routes pending typed generation in router.d.ts
        router.push({
          pathname: '/dapp/sign' as never,
          params: {
            domain: trustedOrigin.hostname,
            requestId: String(storeRequestId),
            method: parsedMethod,
            payload: JSON.stringify(rpcParams),
          },
        });
      } catch (err: unknown) {
        const reason = err instanceof Error ? err.message : String(err);
        console.error('[BrowserScreen] Failed to process WebView RPC message:', reason);

        if (webViewRpcId !== undefined && parsedMethod !== undefined) {
          injectRpcResponseSafely(webViewRef.current, {
            id: webViewRpcId,
            transport: 'webview',
            method: parsedMethod,
            error: { message: `Invalid dApp RPC request: ${reason}` },
          });
        }
      }
    };

    void processRpc();
  }, []);

  // Forward WebView-originated approval outcomes back into the active WebView tab
  // only when the active tab is still on the exact origin that initiated the request.
  useEffect(() => {
    const unsubscribe = dappRequestStore.subscribe((response) => {
      if (response.transport !== 'webview') {
        return;
      }

      const route = pendingWebViewRoutesRef.current.get(response.id);

      if (!route) {
        return;
      }

      pendingWebViewRoutesRef.current.delete(response.id);

      const activeTabOrigin = parseTrustedDappOrigin(currentUrlRef.current);

      if (!activeTabOrigin || activeTabOrigin.origin !== route.expectedOrigin) {
        console.warn(
          '[BrowserScreen] Dropped dApp response after cross-origin navigation:',
          route.expectedOrigin
        );

        return;
      }

      injectRpcResponseSafely(webViewRef.current, {
        ...response,
        id: route.webViewRpcId,
      });
    });

    return unsubscribe;
  }, []);

  const progressBarStyle = useAnimatedStyle(() => ({
    width: `${Math.min(100, progressAnim.value * 100)}%`,
    opacity: progressAnim.value > 0 && progressAnim.value < 1 ? 1 : 0,
  }));

  return (
    <AppScreen style={styles.container}>
      <View style={styles.headerBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open tabs (${tabs.length})`}
          style={styles.tabsBtn}
          onPress={() => setIsSwitcherOpen(true)}
        >
          <Ionicons name="copy-outline" size={16} color={palette.sand} />
          <Text style={styles.tabsCount}>{tabs.length}</Text>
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
          accessibilityLabel="Close browser"
          style={styles.headerIconBtn}
          onPress={() => router.back()}
        >
          <Ionicons name="close" size={22} color={palette.sand} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isLoading ? 'Stop loading' : 'Reload page'}
          style={styles.headerIconBtn}
          onPress={handleReload}
        >
          <Ionicons name={isLoading ? 'close-outline' : 'reload-outline'} size={20} color={palette.sand} />
        </Pressable>
      </View>

      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressBar, progressBarStyle]} />
      </View>

      <View style={styles.viewport}>
        <DappBrowser
          key={activeTab?.id}
          ref={webViewRef}
          url={currentUrl}
          onLoadStart={handleLoadStart}
          onLoadEnd={handleLoadEnd}
          onLoadProgress={handleProgress}
          onNavigationStateChange={handleNavChange}
          onMessage={handleMessage}
        />
      </View>

      <View style={[styles.toolbar, { paddingBottom: insets.bottom }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={[styles.toolBtn, !canGoBack && styles.toolBtnDisabled]}
          onPress={handleGoBack}
          disabled={!canGoBack}
        >
          <Ionicons name="chevron-back" size={22} color={canGoBack ? palette.sand : 'rgba(255, 250, 242, 0.25)'} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go forward"
          style={[styles.toolBtn, !canGoForward && styles.toolBtnDisabled]}
          onPress={handleGoForward}
          disabled={!canGoForward}
        >
          <Ionicons name="chevron-forward" size={22} color={canGoForward ? palette.sand : 'rgba(255, 250, 242, 0.25)'} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New tab"
          style={styles.toolBtn}
          onPress={addTab}
        >
          <Ionicons name="add-circle-outline" size={22} color={palette.sand} />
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

      <TabSwitcher
        visible={isSwitcherOpen}
        tabs={tabs}
        activeTabId={activeTabId}
        onSelect={selectTab}
        onCloseTab={closeTab}
        onNewTab={addTab}
        onDismiss={() => setIsSwitcherOpen(false)}
      />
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
  tabsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 250, 242, 0.16)',
  },
  tabsCount: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 13,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 6,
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
