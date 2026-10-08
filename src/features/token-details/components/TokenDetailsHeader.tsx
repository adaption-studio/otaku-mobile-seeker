import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageProps } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

type TokenDetailsHeaderProps = {
  name: string;
  ticker: string;
  icon: ImageProps['source'];
  onBack: () => void;
};

export const TokenDetailsHeader = memo(function TokenDetailsHeader({
  name,
  ticker,
  icon,
  onBack,
}: TokenDetailsHeaderProps) {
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
          <AppText style={styles.nameText} numberOfLines={1}>
            {name}
          </AppText>
          <AppText style={styles.tickerText} numberOfLines={1}>
            {ticker}
          </AppText>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  },
  tokenIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  nameTickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nameText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 17,
    lineHeight: 21,
    color: palette.white,
  },
  tickerText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 17,
    lineHeight: 21,
    color: 'rgba(255, 255, 255, 0.65)',
  },
});
