import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { memo } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';

type DeleteAgentModalProps = {
  visible: boolean;
  agentName: string;
  onCancel: () => void;
  onConfirmDelete: () => void;
};

export const DeleteAgentModal = memo(function DeleteAgentModal({
  visible,
  agentName,
  onCancel,
  onConfirmDelete,
}: DeleteAgentModalProps) {
  const { t } = useTranslation();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <BlurView
          intensity={45}
          tint="default"
          experimentalBlurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <Pressable
          style={styles.modalCard}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Top Destructive Icon */}
          <View style={styles.iconCircle}>
            <Ionicons name="trash-outline" size={26} color="#FF4B4B" />
          </View>

          {/* Title */}
          <AppText style={styles.title}>{t('agentHeader.deleteTitle')}</AppText>

          {/* Body Description */}
          <AppText style={styles.body}>
            {t('agentHeader.deleteBody', { name: agentName })}
          </AppText>

          {/* Action Buttons */}
          <View style={styles.buttonRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.cancel')}
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && styles.pressed,
              ]}
              onPress={onCancel}
            >
              <AppText style={styles.cancelText}>{t('common.cancel')}</AppText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.delete')}
              style={({ pressed }) => [
                styles.deleteButton,
                pressed && styles.pressed,
              ]}
              onPress={onConfirmDelete}
            >
              <AppText style={styles.deleteText}>{t('common.delete')}</AppText>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#202020',
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 75, 75, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontFamily: Fonts.displayMedium,
    fontSize: 20,
    lineHeight: 24,
    color: '#FFFFFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  body: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.60)',
    textAlign: 'center',
    marginBottom: 24,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  cancelButton: {
    flex: 1,
    height: 48,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  deleteButton: {
    flex: 1,
    height: 48,
    borderRadius: 100,
    backgroundColor: '#FF4B4B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.7,
  },
});
