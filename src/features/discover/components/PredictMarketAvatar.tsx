import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageSource } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictCategory } from '../domain/discoverTypes';

const POLITICS_ICON = require('@/assets/discover/predict-gov.svg');

const CRYPTO_ICON = require('@/assets/discover/predict-bitcoin.svg');

const SPORTS_ICON = require('@/assets/discover/predict-sports.svg');

const CULTURE_ICON = require('@/assets/discover/predict-landscape.svg');

const ESPORTS_ICON = require('@/assets/discover/predict-esports.svg');

const ECONOMICS_ICON = require('@/assets/discover/predict-stock.svg');

type CategoryTheme = {
  icon?: ImageSource;
  ionicon?: keyof typeof Ionicons.glyphMap;
  bgColor: string;
  tintColor: string;
};

const CATEGORY_THEMES: Record<Exclude<PredictCategory, 'All'>, CategoryTheme> = {
  Politics: {
    icon: POLITICS_ICON,
    bgColor: 'rgba(59, 130, 246, 0.16)',
    tintColor: '#60A5FA',
  },
  Crypto: {
    icon: CRYPTO_ICON,
    bgColor: 'rgba(245, 158, 11, 0.18)',
    tintColor: '#FBBF24',
  },
  Sports: {
    icon: SPORTS_ICON,
    bgColor: 'rgba(34, 197, 94, 0.16)',
    tintColor: '#4ADE80',
  },
  Culture: {
    icon: CULTURE_ICON,
    bgColor: 'rgba(168, 85, 247, 0.16)',
    tintColor: '#C084FC',
  },
  Esports: {
    icon: ESPORTS_ICON,
    bgColor: 'rgba(239, 68, 68, 0.16)',
    tintColor: '#F87171',
  },
  Economics: {
    icon: ECONOMICS_ICON,
    bgColor: 'rgba(20, 184, 166, 0.16)',
    tintColor: '#2DD4BF',
  },
  Tech: {
    ionicon: 'hardware-chip-outline',
    bgColor: 'rgba(56, 189, 248, 0.16)',
    tintColor: '#38BDF8',
  },
  Finance: {
    ionicon: 'trending-up-outline',
    bgColor: 'rgba(52, 211, 153, 0.16)',
    tintColor: '#34D399',
  },
  Weather: {
    ionicon: 'partly-sunny-outline',
    bgColor: 'rgba(245, 158, 11, 0.16)',
    tintColor: '#FBBF24',
  },
  Mentions: {
    ionicon: 'chatbubble-ellipses-outline',
    bgColor: 'rgba(236, 72, 153, 0.16)',
    tintColor: '#F472B6',
  },
};

type PredictMarketAvatarProps = {
  imageUrl?: string;
  category: Exclude<PredictCategory, 'All'>;
  size?: number;
  borderRadius?: number;
  fallbackText?: string;
  fallbackBgColor?: string;
};

/** Market thumbnail with dark-mode hairline outline and category SVG fallback. */
export const PredictMarketAvatar = memo(function PredictMarketAvatar({
  imageUrl,
  category,
  size = 40,
  borderRadius,
  fallbackText,
  fallbackBgColor,
}: PredictMarketAvatarProps) {
  const resolvedRadius = borderRadius ?? Math.round(size / 2);
  const theme = CATEGORY_THEMES[category];

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: resolvedRadius,
          backgroundColor: fallbackBgColor ?? theme.bgColor,
        },
      ]}
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={{ width: size, height: size, borderRadius: resolvedRadius }}
          contentFit="cover"
        />
      ) : fallbackText ? (
        <AppText style={[styles.initials, { fontSize: Math.round(size * 0.36) }]}>
          {fallbackText}
        </AppText>
      ) : theme.ionicon ? (
        <Ionicons
          name={theme.ionicon}
          size={Math.round(size * 0.5)}
          color={theme.tintColor}
        />
      ) : (
        <Image
          source={theme.icon}
          style={{ width: Math.round(size * 0.5), height: Math.round(size * 0.5) }}
          contentFit="contain"
          tintColor={theme.tintColor}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  initials: {
    fontFamily: Fonts.displayBold,
    color: '#FFFFFF',
  },
});
