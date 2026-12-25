import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Spacing } from '@/design/foundations/spacing';

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}

/**
 * Handles the `otakufinance://plugins/oauth-callback?status=...&slug=...` deep link
 * returned by the backend after MCP OAuth 2.1 sign-in (Notion, Google Sheets, PayBox, etc.)
 * and replaces cleanly into `/plugins` so the user never lands on `+not-found`.
 */
export default function PluginOAuthCallbackRoute() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    status?: string | string[];
    slug?: string | string[];
    reason?: string | string[];
  }>();

  const redirectedRef = useRef(false);

  useEffect(() => {
    if (redirectedRef.current) {
      return;
    }

    redirectedRef.current = true;
    const status = firstParam(params.status);
    const slug = firstParam(params.slug);
    const reason = firstParam(params.reason);
    const nextParams: Record<string, string> = {};

    if (status && status.trim().length > 0) {
      nextParams.oauthStatus = status.trim();
    }

    if (slug && slug.trim().length > 0) {
      nextParams.oauthSlug = slug.trim();
    }

    if (reason && reason.trim().length > 0) {
      nextParams.oauthReason = reason.trim();
    }

    router.replace({
      pathname: '/plugins',
      params: nextParams,
    });
  }, [params.reason, params.slug, params.status, router]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="small" color={palette.brandRed} />
      <AppText variant="caption" color="textSecondary">
        Completing connector sign-in…
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    backgroundColor: palette.ink,
  },
});
