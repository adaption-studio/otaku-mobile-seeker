import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

const LOGOUT_ICON = require('@/assets/profile/logout.svg');

type ProfileLogoutButtonProps = {
  onPress: () => void;
};

export const ProfileLogoutButton = memo(function ProfileLogoutButton({
  onPress,
}: ProfileLogoutButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Log Out"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Image
        source={LOGOUT_ICON}
        style={styles.icon}
        tintColor={palette.white}
        contentFit="contain"
      />
      <AppText style={styles.buttonText}>Log Out</AppText>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  button: {
    backgroundColor: palette.brandRed,
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    marginBottom: 40,
    elevation: 3,
    shadowColor: palette.brandRed,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  icon: {
    width: 18,
    height: 18,
  },
  buttonText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
  },
});
