import { useCallback, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { useConnectivity } from '@/features/network/hooks/useConnectivity';
import { useTranslation } from '@/shared/hooks/useTranslation';

const internetIssueIcon = require('@/../assets/jail-break/internet-issue.svg');

/**
 * Clean floating offline warning UX.
 *
 * Displays a subtle floating pill when offline.
 * Tapping opens an informative modal with blur backdrop and retry controls.
 */
export function InternetIssueWarning() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { isOffline, checkConnectivity } = useConnectivity();
  const [modalVisible, setModalVisible] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const openModal = useCallback(() => setModalVisible(true), []);
  const closeModal = useCallback(() => setModalVisible(false), []);

  const handleRetry = useCallback(async () => {
    setIsRetrying(true);

    try {
      const isOnline = await checkConnectivity();

      if (isOnline) {
        setModalVisible(false);
      }
    } catch (error: unknown) {
      console.warn('[InternetIssueWarning] Retry check error:', error);
    } finally {
      setIsRetrying(false);
    }
  }, [checkConnectivity]);

  if (!isOffline) {
    return null;
  }

  return (
    <>
      <View
        style={[
          styles.floatingContainer,
          { bottom: insets.bottom + 136, right: 16 },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Network offline indicator"
          onPress={openModal}
        >
          <AppSquircle
            borderRadius={14}
            cornerSmoothing={100}
            preserveSmoothing={true}
            backgroundColor="rgba(255, 255, 255, 0.05)"
            style={styles.iconButton}
          >
            <Image
              source={internetIssueIcon}
              style={styles.iconImage}
              contentFit="contain"
            />
          </AppSquircle>
        </Pressable>
      </View>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeModal}
      >
        <BlurView
          intensity={45}
          tint="default"
          style={StyleSheet.absoluteFill}
          experimentalBlurMethod="dimezisBlurView"
        />
        <View style={styles.modalOverlay}>
          <AppSquircle
            borderRadius={32}
            cornerSmoothing={100}
            preserveSmoothing={true}
            backgroundColor={palette.ink}
            borderWidth={1}
            borderColor="#333333"
            style={styles.modalContent}
          >
            <View style={styles.warningIconContainer}>
              <Ionicons name="warning" size={32} color={palette.warning} />
            </View>

            <AppText variant="subtitle" style={styles.modalTitle}>
              {t('networkUi.title')}
            </AppText>

            <AppText variant="body" color="textSecondary" style={styles.modalText}>
              {t('networkUi.body')}
            </AppText>

            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel"
                style={styles.cancelButton}
                onPress={closeModal}
              >
                <AppText variant="label" style={styles.cancelButtonText}>
                  {t('common.cancel')}
                </AppText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('networkActions.retry')}
                style={[
                  styles.retryButton,
                  isRetrying && styles.retryButtonDisabled,
                ]}
                disabled={isRetrying}
                onPress={handleRetry}
              >
                <AppText variant="label" style={styles.retryButtonText}>
                  {isRetrying ? t('networkActions.checking') : t('networkActions.retry')}
                </AppText>
              </Pressable>
            </View>
          </AppSquircle>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    zIndex: 999,
  },
  iconButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconImage: {
    width: 24,
    height: 24,
    opacity: 0.9,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    padding: 24,
    alignItems: 'center',
  },
  warningIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: palette.warningSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    marginBottom: 12,
    textAlign: 'center',
  },
  modalText: {
    textAlign: 'center',
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
    width: '100%',
  },
  cancelButton: {
    flex: 1,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: palette.surfaceElevated,
  },
  cancelButtonText: {
    color: palette.white,
  },
  retryButton: {
    flex: 1,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: palette.brandRedAlt,
  },
  retryButtonDisabled: {
    opacity: 0.6,
  },
  retryButtonText: {
    color: palette.white,
  },
});
