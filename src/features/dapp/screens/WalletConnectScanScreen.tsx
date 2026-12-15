import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { memo, useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/design/components/AppButton';
import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { extractWalletConnectUri, walletConnectService } from '@/services/walletconnect';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { useNotification } from '@/shared/providers/NotificationProvider';

export const WalletConnectScanScreen = memo(function WalletConnectScanScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [isPairing, setIsPairing] = useState(false);
  const scanLockRef = useRef(false);
  const { showError, showSuccess } = useNotification();

  const isConfigured = walletConnectService.isConfigured();

  const pairWithValue = useCallback(
    async (raw: string, source: 'qr' | 'paste') => {
      if (scanLockRef.current) {
        return;
      }

      if (extractWalletConnectUri(raw) === null) {
        if (source === 'paste') {
          showError('Invalid URI', 'Clipboard does not contain a valid WalletConnect (wc:) URI.');
        }

        return;
      }

      scanLockRef.current = true;
      setIsPairing(true);

      try {
        const result = await walletConnectService.pairFromUrlOrUri(raw, source);

        if (!result.paired) {
          showError('Connection Failed', result.reason ?? 'Unable to pair with dApp.');
          scanLockRef.current = false;
          setIsPairing(false);

          return;
        }

        showSuccess('Connecting to dApp', 'Waiting for Sign-In or session request…');
        router.back();
      } catch (err: unknown) {
        showError(
          'Connection Error',
          err instanceof Error ? err.message : 'Failed to pair with WalletConnect URI.'
        );
        scanLockRef.current = false;
        setIsPairing(false);
      }
    },
    [showError, showSuccess]
  );

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (!result.data) {
        return;
      }

      void pairWithValue(result.data, 'qr');
    },
    [pairWithValue]
  );

  const handlePasteUri = useCallback(async () => {
    try {
      const text = await Clipboard.getStringAsync();

      if (!text.trim()) {
        showError('Clipboard Empty', 'Copy a WalletConnect wc: link from the dApp first.');

        return;
      }

      await pairWithValue(text.trim(), 'paste');
    } catch (err: unknown) {
      showError(
        'Clipboard Error',
        err instanceof Error ? err.message : 'Could not read WalletConnect link from clipboard.'
      );
    }
  }, [pairWithValue, showError]);

  return (
    <AppScreen
      edges={[]}
      style={[
        styles.container,
        { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 },
      ]}
    >
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close scanner"
          style={styles.closeBtn}
          onPress={() => router.back()}
        >
          <Ionicons name="close" size={22} color={palette.sand} />
        </Pressable>

        <AppText style={styles.headerTitle}>{t('dappUi.signInWithOtaku')}</AppText>
        <View style={styles.closePlaceholder} />
      </View>

      <View style={styles.body}>
        <AppText style={styles.subtitle}>
          {t('dappUi.scanSubtitle')}
        </AppText>

        {!isConfigured ? (
          <View style={styles.configNotice}>
            <Ionicons name="information-circle-outline" size={18} color="#FBBF24" />
            <AppText style={styles.configNoticeText}>
              Set EXPO_PUBLIC_WALLETCONNECT_PROJECT_ID in .env to enable external WalletConnect relay pairing.
            </AppText>
          </View>
        ) : null}

        <View style={styles.cameraFrame}>
          {permission?.granted ? (
            <CameraView
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={isPairing ? undefined : handleBarcodeScanned}
            />
          ) : (
            <View style={styles.permissionBox}>
              <Ionicons name="camera-outline" size={40} color="rgba(255, 250, 242, 0.5)" />
              <AppText style={styles.permissionTitle}>{t('dappUi.cameraNeeded')}</AppText>
              <AppText style={styles.permissionCopy}>
                {t('dappUi.cameraCopy')}
              </AppText>
              <AppButton
                label={t('dappUi.allowCamera')}
                variant="primary"
                onPress={() => {
                  void requestPermission();
                }}
              />
            </View>
          )}

          {isPairing ? (
            <View style={styles.pairingOverlay}>
              <ActivityIndicator size="large" color={palette.brandRed} />
              <AppText style={styles.pairingText}>{t('dappUi.pairing')}</AppText>
            </View>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('dappUi.pasteWcLink')}
          style={styles.pasteBtn}
          onPress={() => {
            void handlePasteUri();
          }}
          disabled={isPairing}
        >
          <Ionicons name="clipboard-outline" size={18} color={palette.sand} />
          <AppText style={styles.pasteText}>{t('dappUi.pasteWcLink')}</AppText>
        </Pressable>
      </View>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closePlaceholder: {
    width: 40,
    height: 40,
  },
  headerTitle: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 18,
  },
  body: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 16,
  },
  subtitle: {
    color: 'rgba(255, 250, 242, 0.65)',
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  configNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
  },
  configNoticeText: {
    color: '#FDE68A',
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  cameraFrame: {
    flex: 1,
    maxHeight: 380,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#222222',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
  },
  camera: {
    flex: 1,
  },
  permissionBox: {
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  permissionTitle: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 17,
  },
  permissionCopy: {
    color: 'rgba(255, 250, 242, 0.6)',
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 4,
  },
  pairingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(22, 22, 22, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  pairingText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  pasteBtn: {
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pasteText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
});
