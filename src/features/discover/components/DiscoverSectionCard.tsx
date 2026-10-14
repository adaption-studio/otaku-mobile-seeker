import { Ionicons } from '@expo/vector-icons';
import { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

type DiscoverSectionCardProps = {
  title: string;
  onPressMore: () => void;
  children: ReactNode;
};

/** A titled card section ("Trending Tokens ›") with a "view more" header. */
export const DiscoverSectionCard = memo(function DiscoverSectionCard({
  title,
  onPressMore,
  children,
}: DiscoverSectionCardProps) {
  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View more ${title}`}
        onPress={onPressMore}
        style={({ pressed }) => [styles.headerRow, pressed && styles.pressed]}
      >
        <AppText style={styles.title}>{title}</AppText>
        <Ionicons name="chevron-forward" size={22} color={palette.white} />
      </Pressable>

      <AppSquircle borderRadius={24} borderSmoothing={1} backgroundColor="#202020" style={styles.card}>
        {children}
      </AppSquircle>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginBottom: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
    alignSelf: 'flex-start',
  },
  title: {
    color: palette.white,
    fontFamily: Fonts.displayMedium,
    fontSize: 22,
    lineHeight: 26,
  },
  card: {
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  pressed: {
    opacity: 0.7,
  },
});
