import { useRouter } from 'expo-router';
import { memo, useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { ReceiveHeader } from '../components/ReceiveHeader';
import { ReceiveOptionRow } from '../components/ReceiveOptionRow';
import { ReceiveQrCard } from '../components/ReceiveQrCard';
import { useReceiveScreen } from '../hooks/useReceiveScreen';

interface ReceiveScreenProps {
  initialWalletAddress?: string;
}

export const ReceiveScreen = memo(function ReceiveScreen({
  initialWalletAddress,
}: ReceiveScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { walletAddress, isCopied, copyAddress } =
    useReceiveScreen(initialWalletAddress);

  const handleClose = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/portfolio');
    }
  }, [router]);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      {/* Header (Figma node 447:2464) */}
      <ReceiveHeader onClose={handleClose} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mainContainer}>
          {/* Main QR Card (Figma node 447:2472) */}
          <ReceiveQrCard
            walletAddress={walletAddress}
            onCopyAddress={copyAddress}
            isCopied={isCopied}
          />

          {/* Option Rows (Figma node 447:2482) */}
          <View style={styles.optionsGroup}>
            <ReceiveOptionRow label="Bank or Card" />
            <ReceiveOptionRow label="Bridge" />
          </View>
        </View>
      </ScrollView>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  mainContainer: {
    width: '100%',
    gap: 14,
  },
  optionsGroup: {
    width: '100%',
    gap: 12,
  },
});
