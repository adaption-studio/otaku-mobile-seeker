import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

import type { DappRequestMethod } from '@/shared/dapp/dappRequestStore';
import { useDappSignRequest } from '../hooks/useDappSignRequest';

function formatSol(value: number): string {
  const sign = value > 0 ? '+' : '';

  return `${sign}${value.toFixed(6)} SOL`;
}

export const SignRequestModal = memo(function SignRequestModal() {
  const insets = useSafeAreaInsets();

  const { domain, requestId, method, payload } = useLocalSearchParams<{
    domain?: string;
    requestId?: string;
    method?: string;
    payload?: string;
  }>();

  // SAFETY: `method` originates from the injected provider's fixed method set.
  const requestMethod = (method ?? 'signTransaction') as DappRequestMethod;
  const isMessage = requestMethod === 'signMessage';
  const displayDomain = domain ?? 'dApp';

  const { isLoading, isSigning, error, preview, transactionCount, messageText, approve, reject } = useDappSignRequest({
    requestId: Number(requestId ?? '0'),
    origin: displayDomain,
    method: requestMethod,
    payload: payload ?? '{}',
  });

  const handleApprove = useCallback(() => {
    void approve().then(() => router.back());
  }, [approve]);

  const handleReject = useCallback(() => {
    reject();
    router.back();
  }, [reject]);

  const isBusy = isLoading || isSigning;

  return (
    <AppScreen style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons
              name={isMessage ? 'document-text-outline' : 'swap-horizontal-outline'}
              size={32}
              color={palette.sand}
            />
          </View>
          <Text style={styles.title}>{isMessage ? 'Sign Message' : 'Approve Transaction'}</Text>
          <Text style={styles.domainText}>{displayDomain}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardHeader}>{isMessage ? 'MESSAGE CONTENT' : 'TRANSACTION PREVIEW'}</Text>

          {isLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={palette.sand} />
              <Text style={styles.previewText}>Simulating transaction…</Text>
            </View>
          ) : (
            <ScrollView style={styles.previewScroll} showsVerticalScrollIndicator>
              {isMessage ? (
                <Text style={styles.previewText}>{messageText}</Text>
              ) : (
                <View>
                  {preview === null ? (
                    <Text style={styles.previewText}>No preview available.</Text>
                  ) : (
                    <>
                      <Text style={styles.previewText}>
                        {transactionCount > 1 ? `${transactionCount} transactions\n` : ''}
                        Estimate: {formatSol(preview.solChange)}
                      </Text>
                      <Text style={styles.previewSubtle}>Network fee ≈ {formatSol(-preview.estimatedFeeSol)}</Text>
                      {preview.tokenDeltas.map((delta) => (
                        <Text key={delta.mint} style={styles.previewText}>
                          {delta.direction === 'sent' ? '−' : '+'}
                          {delta.amount} {delta.mint.slice(0, 4)}…{delta.mint.slice(-4)}
                        </Text>
                      ))}
                      {!preview.success ? (
                        <Text style={styles.previewError}>Simulation failed: {preview.error}</Text>
                      ) : null}
                    </>
                  )}
                </View>
              )}
            </ScrollView>
          )}

          {error !== null ? <Text style={styles.previewError}>{error}</Text> : null}

          <View style={styles.securityRow}>
            <Ionicons name="lock-closed-outline" size={16} color="#4ADE80" />
            <Text style={styles.securityText}>Requires biometric or PIN confirmation to sign</Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reject request"
            style={styles.rejectBtn}
            onPress={handleReject}
            disabled={isSigning}
          >
            <Text style={styles.rejectText}>Reject</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Approve and sign"
            style={[styles.approveBtn, isBusy && styles.approveBtnDisabled]}
            onPress={handleApprove}
            disabled={isBusy}
          >
            {isSigning ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.approveText}>Approve</Text>
            )}
          </Pressable>
        </View>
      </View>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#161616',
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 24,
  },
  domainText: {
    color: '#4ADE80',
    fontFamily: Fonts.medium,
    fontSize: 16,
  },
  card: {
    maxHeight: 360,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 250, 242, 0.05)',
    borderWidth: 1,
    borderColor: '#333333',
    padding: 20,
    gap: 12,
  },
  cardHeader: {
    color: 'rgba(255, 250, 242, 0.4)',
    fontFamily: Fonts.medium,
    fontSize: 12,
    letterSpacing: 1,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  previewScroll: {
    maxHeight: 200,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 12,
    padding: 12,
  },
  previewText: {
    color: palette.sand,
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  previewSubtle: {
    color: 'rgba(255, 250, 242, 0.55)',
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  previewError: {
    color: '#F87171',
    fontFamily: Fonts.regular,
    fontSize: 13,
    marginTop: 8,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  securityText: {
    color: '#4ADE80',
    fontFamily: Fonts.regular,
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  rejectBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rejectText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
  approveBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#E53935',
    justifyContent: 'center',
    alignItems: 'center',
  },
  approveBtnDisabled: {
    opacity: 0.6,
  },
  approveText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
});
