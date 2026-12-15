import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { ExtendedPredictMarketDetail } from '../domain/predictTypes';

type PredictDetailHeaderProps = {
  market: ExtendedPredictMarketDetail;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onBack: () => void;
};

export const PredictDetailHeader = memo(function PredictDetailHeader({
  market,
  onBack,
}: PredictDetailHeaderProps) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [market.imageUrl]);

  const handleShare = useCallback(() => {
    void Share.share({
      message: `Check out "${market.title}" prediction market on Otaku!`,
    });
  }, [market.title]);

  return (
    <View style={styles.container}>
      <View style={styles.navRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={onBack}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>

        <View style={styles.titleCluster}>
          {market.imageUrl && !imageFailed ? (
            <Image
              source={{ uri: market.imageUrl }}
              style={styles.eventThumb}
              contentFit="cover"
              cachePolicy="memory-disk"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <View style={styles.fallbackThumb}>
              <Ionicons name="stats-chart" size={18} color="#FFFFFF" />
            </View>
          )}

          <View style={styles.titleTextWrap}>
            <AppText style={styles.titleText} numberOfLines={2} ellipsizeMode="tail">
              {market.title}
            </AppText>
            {market.isLive ? (
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <AppText style={styles.liveText}>LIVE</AppText>
              </View>
            ) : null}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share market"
          onPress={handleShare}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Ionicons name="share-outline" size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#252525',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.75,
  },
  titleCluster: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  eventThumb: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#262626',
    flexShrink: 0,
  },
  fallbackThumb: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  titleTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  titleText: {
    fontFamily: Fonts.bold,
    fontSize: 16.5,
    lineHeight: 21,
    color: palette.white,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22C55E',
  },
  liveText: {
    fontFamily: Fonts.displayBold,
    fontSize: 10.5,
    color: '#22C55E',
  },
});
