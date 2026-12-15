import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppPinInput } from '@/design/components/AppPinInput';
import { AppPinKeypad } from '@/design/components/AppPinKeypad';
import { AppScreen } from '@/design/components/AppScreen';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { Spacing } from '@/design/foundations/spacing';
import { useSecureScreen } from '@/shared/hooks/useSecureScreen';
import { LockResetDialog } from '../components/LockResetDialog';
import { useAppReset } from '../hooks/useAppReset';
import { useOnboardingCopy } from '../hooks/useOnboardingCopy';
import { useUnlock } from '../hooks/useUnlock';

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

type UnlockScreenProps = {
  onUnlocked: () => void;
  displayName?: string;
};

/** Full-screen app lock. The OS authenticates; the app stores no passcode. */
export function UnlockScreen({ onUnlocked, displayName }: UnlockScreenProps) {
  useSecureScreen(true);

  const copy = useOnboardingCopy();

  const { biometricAvailable, pin, appendDigit, removeDigit, unlock, error } =
    useUnlock(onUnlocked);

  const reset = useAppReset();
  const [showReset, setShowReset] = useState(false);

  const greeting = displayName
    ? `${copy.unlock.welcomeBack} ${displayName}`
    : copy.unlock.welcomeBack;

  const initials = displayName ? getInitials(displayName) : '';

  return (
    <AppScreen style={styles.screen}>
      <View style={styles.content}>
        <View style={styles.top}>
          <View style={styles.avatar}>
            {initials ? (
              <Text style={styles.avatarText}>{initials}</Text>
            ) : (
              <Ionicons name="person" size={26} color={palette.cream} />
            )}
          </View>

          <Text style={styles.title}>{greeting}</Text>
          <Text style={styles.subtitle}>{copy.unlock.subtitle}</Text>

          <View style={styles.pin}>
            <AppPinInput value={pin} error={error} />
          </View>
        </View>

        <AppPinKeypad
          onDigit={appendDigit}
          onBackspace={removeDigit}
          onBiometric={biometricAvailable ? () => void unlock() : undefined}
        />

        <Pressable style={styles.forgot} onPress={() => setShowReset(true)}>
          <Text style={styles.forgotText}>{copy.unlock.forgotPin}</Text>
        </Pressable>
      </View>

      <LockResetDialog
        visible={showReset}
        onCancel={() => setShowReset(false)}
        onConfirm={() => {
          setShowReset(false);
          reset();
        }}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2000,
    paddingHorizontal: Spacing.four,
    backgroundColor: palette.ink,
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.six,
    paddingBottom: Spacing.four,
  },
  top: {
    alignItems: 'flex-start',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surfaceElevated,
  },
  avatarText: {
    color: palette.cream,
    fontFamily: Fonts.semibold,
    fontSize: 18,
  },
  title: {
    marginTop: Spacing.five,
    color: palette.sand,
    fontFamily: Fonts.bold,
    fontSize: 30,
  },
  subtitle: {
    marginTop: Spacing.two,
    color: palette.pinMuted,
    fontFamily: Fonts.regular,
    fontSize: 16,
  },
  pin: {
    marginTop: Spacing.five,
  },
  forgot: {
    alignItems: 'center',
    paddingVertical: Spacing.two,
  },
  forgotText: {
    color: palette.pinMuted,
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
});
