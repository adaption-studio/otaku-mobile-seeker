import WebView, {
  type WebViewMessageEvent,
  type WebViewNavigation,
} from '@metamask/react-native-webview';
import { forwardRef, memo, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { SOLANA_PROVIDER_SCRIPT } from '../domain/solanaProviderScript';

export type DappBrowserError = {
  description: string;
  code?: number;
};

export type DappBrowserProps = {
  url: string;
  onNavigationStateChange?: (navState: WebViewNavigation) => void;
  onLoadProgress?: (progress: number) => void;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onMessage?: (event: WebViewMessageEvent) => void;
  onError?: (error: DappBrowserError) => void;
};

export const DappBrowser = memo(
  forwardRef<WebView, DappBrowserProps>(function DappBrowser(
    {
      url,
      onNavigationStateChange,
      onLoadProgress,
      onLoadStart,
      onLoadEnd,
      onMessage,
      onError,
    },
    ref
  ) {
    const handleProgress = useCallback(
      (event: { nativeEvent: { progress: number } }) => {
        onLoadProgress?.(event.nativeEvent.progress);
      },
      [onLoadProgress]
    );

    const handleError = useCallback(
      (event: { nativeEvent: { description: string; code?: number } }) => {
        onError?.({
          description: event.nativeEvent.description,
          code: event.nativeEvent.code,
        });
      },
      [onError]
    );

    return (
      <View style={styles.container} collapsable={false}>
        <WebView
          ref={ref}
          source={{ uri: url }}
          style={styles.webview}
          androidLayerType="hardware"
          collapsable={false}
          javaScriptEnabled
          domStorageEnabled
          allowsBackForwardNavigationGestures
          setSupportMultipleWindows={false}
          mixedContentMode="never"
          allowFileAccess={false}
          allowFileAccessFromFileURLs={false}
          allowUniversalAccessFromFileURLs={false}
          injectedJavaScriptBeforeContentLoaded={SOLANA_PROVIDER_SCRIPT}
          onLoadStart={onLoadStart}
          onLoadEnd={onLoadEnd}
          onLoadProgress={handleProgress}
          onNavigationStateChange={onNavigationStateChange}
          onMessage={onMessage}
          onError={handleError}
        />
      </View>
    );
  })
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: '#121212',
  },
});
