import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

/** Feature "pill" used across onboarding headers. */
export function FeaturePill({ text }: { text: string }) {
  return (
    <View style={styles.featureItem}>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

/** "Paste from clipboard" action button with concentric anti-aliased border ring. */
export function ClipboardButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <View style={styles.pasteButtonRing}>
      <Pressable style={styles.pasteButton} onPress={onPress}>
        <Ionicons name="clipboard-outline" size={16} color={palette.sand} />
        <Text style={styles.pasteText}>{label}</Text>
      </Pressable>
    </View>
  );
}

type RedButtonProps = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
};

/** The onboarding primary (brand-red) button. */
export function RedButton({ label, onPress, loading = false, disabled = false }: RedButtonProps) {
  return (
    <Pressable
      style={[styles.redButton, (loading || disabled) && styles.redButtonDisabled]}
      onPress={onPress}
      disabled={loading || disabled}>
      {loading ? (
        <ActivityIndicator color={palette.white} />
      ) : (
        <Text style={styles.redButtonText}>{label}</Text>
      )}
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 20,
  },
  contentTop: {
    paddingTop: 80,
  },
  headerContainer: {
    gap: 32,
  },
  titleContainer: {
    minHeight: 80,
    justifyContent: 'center',
  },
  title: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 30,
    lineHeight: 38,
    textAlign: 'left',
  },
  featureContainer: {
    gap: 12,
    width: '100%',
    alignItems: 'flex-start',
  },
  featureItem: {
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: palette.creamTranslucent,
    alignItems: 'center',
  },
  featureText: {
    color: palette.sand,
    fontFamily: Fonts.regular,
    fontSize: 16,
  },
  bottomSection: {
    gap: 12,
  },
  actionArea: {
    justifyContent: 'flex-end',
    gap: 16,
  },
  inputContainer: {
    backgroundColor: '#f2f2f205',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#333333',
    height: 56,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  input: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  pasteButtonRing: {
    padding: 1.25,
    borderRadius: 13,
    backgroundColor: '#383838',
    alignSelf: 'flex-start',
  },
  pasteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: '#2A2A2A',
    borderRadius: 11.75,
    overflow: 'hidden',
  },
  pasteText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  redButton: {
    backgroundColor: palette.brandRedAlt,
    height: 56,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  redButtonText: {
    color: palette.white,
    fontFamily: Fonts.semibold,
    fontSize: 16,
  },
  redButtonDisabled: {
    opacity: 0.7,
  },
  errorText: {
    color: palette.brandRedAlt,
    fontFamily: Fonts.regular,
    fontSize: 12,
    marginBottom: -2,
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fffaf20d',
    borderRadius: 12,
    padding: 15,
  },
  switchLabel: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  switchTextGroup: {
    flex: 1,
    marginRight: 12,
  },
  switchSubLabel: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontFamily: Fonts.regular,
    fontSize: 12,
    marginTop: 2,
  },
});
