import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { TokenSocials } from '../domain/tokenTypes';

const GLOBE_ICON = require('@/assets/token-details-screen/globe.svg');

const TG_ICON = require('@/assets/token-details-screen/tg.svg');

const DISCORD_ICON = require('@/assets/token-details-screen/discord.svg');

const X_ICON = require('@/assets/token-details-screen/x-logo.svg');

type TokenSocialLinksProps = {
  socials: TokenSocials;
  onOpenLink: (url?: string) => void;
};

export const TokenSocialLinks = memo(function TokenSocialLinks({
  socials,
  onOpenLink,
}: TokenSocialLinksProps) {
  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Website"
        onPress={() => onOpenLink(socials.website)}
        style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
      >
        <Image source={GLOBE_ICON} style={styles.icon} contentFit="contain" />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Telegram"
        onPress={() => onOpenLink(socials.telegram)}
        style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
      >
        <Image source={TG_ICON} style={styles.icon} contentFit="contain" />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Discord"
        onPress={() => onOpenLink(socials.discord)}
        style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
      >
        <Image source={DISCORD_ICON} style={styles.icon} contentFit="contain" />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="X / Twitter"
        onPress={() => onOpenLink(socials.x)}
        style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
      >
        <Image source={X_ICON} style={styles.icon} contentFit="contain" />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 19,
    marginBottom: 24,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconButtonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.95 }],
  },
  icon: {
    width: 18,
    height: 18,
  },
});
