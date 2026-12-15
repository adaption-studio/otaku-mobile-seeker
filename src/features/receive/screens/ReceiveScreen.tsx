import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { memo, useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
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
  const { t } = useTranslation();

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
          {walletAddress ? (
            /* Main QR Card (Figma node 447:2472) */
            <ReceiveQrCard
              walletAddress={walletAddress}
              onCopyAddress={copyAddress}
              isCopied={isCopied}
            />
          ) : (
            <View style={styles.errorContainer}>
              <View style={styles.errorIconCircle}>
                <Ionicons name="warning-outline" size={40} color={palette.brandRed} />
              </View>
              <AppText style={styles.errorTitle}>{t('receiveUi.walletUnavailableTitle')}</AppText>
              <AppText style={styles.errorSubtitle}>
                {t('receiveUi.walletUnavailableBody')}
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('receiveUi.returnToPortfolio')}
                style={styles.errorButton}
                onPress={handleClose}
              >
                <AppText style={styles.errorButtonText}>{t('receiveUi.returnToPortfolio')}</AppText>
              </Pressable>
            </View>
          )}

          {/* Option Rows (Figma node 447:2482) */}
          <View style={styles.optionsGroup}>
            <ReceiveOptionRow label={t('receiveUi.bankOrCard')} />
            <ReceiveOptionRow label={t('receiveUi.bridge')} />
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
  errorContainer: {
    width: '100%',
    backgroundColor: '#202020',
    borderRadius: 36,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 28,
    alignItems: 'center',
    gap: 14,
  },
  errorIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 56, 60, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorTitle: {
    fontFamily: Fonts.medium,
    fontSize: 20,
    color: palette.sand,
    textAlign: 'center',
  },
  errorSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: 'rgba(255, 250, 242, 0.6)',
    textAlign: 'center',
    lineHeight: 20,
  },
  errorButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: palette.brandRed,
  },
  errorButtonText: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  optionsGroup: {
    width: '100%',
    gap: 12,
  },
});
