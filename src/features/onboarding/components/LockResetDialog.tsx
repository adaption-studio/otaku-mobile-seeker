import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';
import { OnboardingCopy } from '../domain/onboardingCopy';

type LockResetDialogProps = {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Confirmation card shown from the unlock screen's "Forgot Passcode?". */
export function LockResetDialog({ visible, onCancel, onConfirm }: LockResetDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <Ionicons name="warning" size={32} color={palette.warning} />
          </View>

          <Text style={styles.title}>{OnboardingCopy.reset.title}</Text>
          <Text style={styles.body}>{OnboardingCopy.reset.body}</Text>

          <View style={styles.actions}>
            <Pressable style={styles.cancelButton} onPress={onCancel}>
              <Text style={styles.cancelText}>{OnboardingCopy.reset.cancel}</Text>
            </Pressable>

            <Pressable style={styles.confirmButton} onPress={onConfirm}>
              <Text style={styles.confirmText}>{OnboardingCopy.reset.confirm}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: palette.overlay,
  },
  card: {
    width: '100%',
    alignItems: 'center',
    padding: Spacing.four,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: palette.dotEmpty,
    backgroundColor: palette.ink,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.three,
    backgroundColor: palette.warningSoft,
  },
  title: {
    color: palette.white,
    fontFamily: Fonts.semibold,
    fontSize: 20,
    marginBottom: Spacing.two,
  },
  body: {
    color: palette.cream,
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.four,
    width: '100%',
  },
  cancelButton: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    backgroundColor: palette.surfaceElevated,
  },
  cancelText: {
    color: palette.white,
    fontFamily: Fonts.medium,
  },
  confirmButton: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    backgroundColor: palette.brandRedAlt,
  },
  confirmText: {
    color: palette.white,
    fontFamily: Fonts.medium,
  },
});
