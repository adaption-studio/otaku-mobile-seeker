import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageProps } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { normalizeTokenDisplayName } from '@/shared/tokens/displayName';

type TokenDetailsHeaderProps = {
  name: string;
  ticker: string;
  icon: ImageProps['source'];
  isBookmarked?: boolean;
  onBack: () => void;
  onToggleBookmark?: () => void;
};

export const TokenDetailsHeader = memo(function TokenDetailsHeader({
  name,
  ticker,
  icon,
  isBookmarked = false,
  onBack,
  onToggleBookmark,
}: TokenDetailsHeaderProps) {
  const displayName = normalizeTokenDisplayName(name);

  return (
    <View style={styles.container}>
      {/* Back button */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
      >
        <Ionicons name="chevron-back" size={20} color={palette.white} />
      </Pressable>

      {/* Token Pill */}
      <View style={styles.tokenPill}>
        <Image source={icon} style={styles.tokenIcon} contentFit="cover" />

        <View style={styles.nameTickerRow}>
          <AppText style={styles.nameText} numberOfLines={1} ellipsizeMode="tail">
            {displayName}
          </AppText>
          <AppText style={styles.tickerText} numberOfLines={1} ellipsizeMode="tail">
            {ticker}
          </AppText>
        </View>
      </View>

      {/* Bookmark star button */}
      {onToggleBookmark ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Bookmark token'}
          accessibilityState={{ selected: isBookmarked }}
          onPress={onToggleBookmark}
          style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
        >
          <Ionicons
            name={isBookmarked ? 'star' : 'star-outline'}
            size={20}
            color={isBookmarked ? palette.warning : palette.white}
          />
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 19,
    paddingVertical: 12,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#252525',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  backButtonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  tokenPill: {
    height: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 100,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    flexShrink: 1,
    overflow: 'hidden',
  },
  tokenIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    flexShrink: 0,
  },
  nameTickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  nameText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
    flexShrink: 1,
  },
  tickerText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.65)',
    flexShrink: 0,
    maxWidth: 96,
  },
});
