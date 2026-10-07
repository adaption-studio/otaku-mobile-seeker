import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { LiquidGlassView } from 'react-native-liquid-glassmorphism';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { CollectibleItem } from '@/features/portfolio/domain/portfolioTypes';

type CollectibleGridItemProps = {
  item: CollectibleItem;
  onPress?: (item: CollectibleItem) => void;
};

export const CollectibleGridItem = memo(function CollectibleGridItem({
  item,
  onPress,
}: CollectibleGridItemProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.name}
      onPress={() => onPress?.(item)}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}>
      <AppSquircle
        borderRadius={30}
        borderSmoothing={1}
        style={styles.squircleWrapper}>
        <Image
          source={item.image}
          style={styles.image}
          contentFit="cover"
          contentPosition="top"
        />

        {/* Floating Liquid-Glassmorphism Name Badge */}
        <LiquidGlassView
          variant="clear"
          intensity={45}
          blurRadius={16}
          rim={false}
          specular={false}
          borderRadius={14}
          tintColor="rgba(255, 255, 255, 0.15)"
          style={styles.nameBadge}>
          <AppText style={styles.badgeText} numberOfLines={1}>
            {item.name}
          </AppText>
        </LiquidGlassView>
      </AppSquircle>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    aspectRatio: 1,
    marginBottom: 12,
  },
  squircleWrapper: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
  nameBadge: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    height: 30,
    maxWidth: '75%',
    paddingHorizontal: 12,
    borderRadius: 15,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  badgeText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 15,
    color: palette.white,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
