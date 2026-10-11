import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

export const SignRequestModal = memo(function SignRequestModal() {
  const insets = useSafeAreaInsets();

  const { domain, method, payload } = useLocalSearchParams<{
    domain?: string;
    requestId?: string;
    method?: string;
    payload?: string;
  }>();

  const isMessage = method === 'signMessage';
  const displayDomain = domain || 'dApp';

  const previewContent = useMemo(() => {
    if (!payload) return 'No payload provided';

    try {
      const parsed = JSON.parse(payload);

      if (isMessage && parsed && 'message' in parsed) {
        const rawMsg = parsed.message;

        if (Array.isArray(rawMsg)) {
          return new TextDecoder().decode(new Uint8Array(rawMsg));
        }

        return String(rawMsg);
      }

      return JSON.stringify(parsed, null, 2);
    } catch (err: unknown) {
      console.warn(
        '[SignRequest] Failed to parse payload as JSON, falling back to raw string:',
        err instanceof Error ? err.message : String(err)
      );

      return payload;
    }
  }, [isMessage, payload]);

  const handleApprove = useCallback(() => {
    // In production, invokes Keystore / Seed Vault signing flow
    router.back();
  }, []);

  const handleReject = useCallback(() => {
    router.back();
  }, []);

  return (
    <AppScreen style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons
              name={isMessage ? 'document-text-outline' : 'swap-horizontal-outline'}
              size={32}
              color={palette.sand}
            />
          </View>
          <Text style={styles.title}>
            {isMessage ? 'Sign Message' : 'Approve Transaction'}
          </Text>
          <Text style={styles.domainText}>{displayDomain}</Text>
        </View>

        {/* Payload / Details Card */}
        <View style={styles.card}>
          <Text style={styles.cardHeader}>
            {isMessage ? 'MESSAGE CONTENT' : 'TRANSACTION DETAILS'}
          </Text>

          <ScrollView style={styles.previewScroll} showsVerticalScrollIndicator>
            <Text style={styles.previewText}>{previewContent}</Text>
          </ScrollView>

          <View style={styles.securityRow}>
            <Ionicons name="lock-closed-outline" size={16} color="#4ADE80" />
            <Text style={styles.securityText}>
              Requires local biometric confirmation to sign
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reject request"
            style={styles.rejectBtn}
            onPress={handleReject}
          >
            <Text style={styles.rejectText}>Reject</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Approve and sign"
            style={styles.approveBtn}
            onPress={handleApprove}
          >
            <Text style={styles.approveText}>Approve</Text>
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
    maxHeight: 320,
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
  previewScroll: {
    maxHeight: 180,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 12,
    padding: 12,
  },
  previewText: {
    color: palette.sand,
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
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
  approveText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
});
