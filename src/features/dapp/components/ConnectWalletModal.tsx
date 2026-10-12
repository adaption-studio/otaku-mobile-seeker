import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useActiveWalletAddress } from '@/services/wallet/walletAccountService';
import { dappRequestStore } from '@/shared/dapp/dappRequestStore';

export const ConnectWalletModal = memo(function ConnectWalletModal() {
  const insets = useSafeAreaInsets();
  const activeAddress = useActiveWalletAddress();

  const { domain, requestId, url } = useLocalSearchParams<{
    domain?: string;
    requestId?: string;
    url?: string;
  }>();

  const displayDomain = domain || 'dApp';

  const handleConnect = useCallback(() => {
    if (!activeAddress) {
      Alert.alert('Wallet locked', 'Unlock your wallet before connecting to a dApp.');

      return;
    }

    dappRequestStore.resolve(Number(requestId ?? '0'), 'connect', { publicKey: activeAddress });
    router.back();
  }, [activeAddress, requestId]);

  const handleDecline = useCallback(() => {
    dappRequestStore.reject(Number(requestId ?? '0'), 'connect', 'The user rejected the connection.');
    router.back();
  }, [requestId]);

  return (
    <AppScreen style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons name="globe-outline" size={32} color={palette.sand} />
          </View>
          <Text style={styles.title}>Connect Wallet</Text>
          <Text style={styles.domainText}>{displayDomain}</Text>
          {url ? <Text style={styles.urlText} numberOfLines={1}>{url}</Text> : null}
          {activeAddress ? (
            <View style={styles.accountBadge}>
              <View style={styles.accountDot} />
              <Text style={styles.accountText}>
                {`${activeAddress.slice(0, 4)}...${activeAddress.slice(-4)}`}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Permissions Card */}
        <View style={styles.card}>
          <Text style={styles.cardHeader}>REQUESTED PERMISSIONS</Text>

          <View style={styles.permItem}>
            <Ionicons name="checkmark-circle" size={18} color="#4ADE80" />
            <Text style={styles.permText}>View your wallet balance and activity</Text>
          </View>

          <View style={styles.permItem}>
            <Ionicons name="checkmark-circle" size={18} color="#4ADE80" />
            <Text style={styles.permText}>Request approval for transactions</Text>
          </View>

          <View style={styles.securityDivider} />

          <View style={styles.permItem}>
            <Ionicons name="shield-checkmark" size={18} color={palette.sand} />
            <Text style={styles.securityText}>
              Your private keys and seed phrase are NEVER shared.
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Decline connection"
            style={styles.declineBtn}
            onPress={handleDecline}
          >
            <Text style={styles.declineText}>Decline</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Connect wallet"
            style={styles.connectBtn}
            onPress={handleConnect}
          >
            <Text style={styles.connectText}>Connect</Text>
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
  urlText: {
    color: 'rgba(255, 250, 242, 0.4)',
    fontFamily: Fonts.regular,
    fontSize: 13,
  },
  accountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    marginTop: 4,
  },
  accountDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ADE80',
  },
  accountText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 12,
  },
  card: {
    borderRadius: 20,
    backgroundColor: 'rgba(255, 250, 242, 0.05)',
    borderWidth: 1,
    borderColor: '#333333',
    padding: 20,
    gap: 14,
  },
  cardHeader: {
    color: 'rgba(255, 250, 242, 0.4)',
    fontFamily: Fonts.medium,
    fontSize: 12,
    letterSpacing: 1,
  },
  permItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  permText: {
    color: palette.sand,
    fontFamily: Fonts.regular,
    fontSize: 14,
    flex: 1,
  },
  securityDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    marginVertical: 4,
  },
  securityText: {
    color: 'rgba(255, 250, 242, 0.7)',
    fontFamily: Fonts.regular,
    fontSize: 13,
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  declineBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  declineText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
  connectBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#E53935',
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
});
