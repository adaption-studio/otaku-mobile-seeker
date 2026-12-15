import { Image } from 'expo-image';
import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictOutcomeItem } from '../domain/predictTypes';

type PredictOutcomeRowProps = {
  outcome: PredictOutcomeItem;
  onSelect: (outcome: PredictOutcomeItem) => void;
};

function formatCents(cents?: number): string {
  if (cents === undefined || !Number.isFinite(cents)) {
    return '50¢';
  }

  if (cents < 1 && cents > 0) {
    return `${cents.toFixed(1)}¢`;
  }

  return Number.isInteger(cents) ? `${cents}¢` : `${cents.toFixed(1)}¢`;
}

function formatProbability(prob: number): string {
  if (prob > 0 && prob < 1) {
    return '<1%';
  }

  return `${Math.round(prob)}%`;
}

export const PredictOutcomeRow = memo(function PredictOutcomeRow({
  outcome,
  onSelect,
}: PredictOutcomeRowProps) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [outcome.imageUrl]);

  const yesCents = outcome.yesPriceCents ?? outcome.probabilityPercent;
  const noCents = outcome.noPriceCents ?? Math.max(0.1, Number((100 - yesCents).toFixed(1)));

  const handleSelectSide = (side: 'yes' | 'no') => {
    const priceCents = side === 'yes' ? yesCents : noCents;
    const priceProb = Math.max(0.001, Math.min(0.999, priceCents / 100));

    onSelect({
      ...outcome,
      side,
      probabilityPercent: Math.round(priceCents),
      multiplier: `${(1 / priceProb).toFixed(1)}x`,
    });
  };

  return (
    <AppSquircle
      borderRadius={22}
      borderSmoothing={1}
      backgroundColor="#202020"
      borderWidth={1}
      borderColor="rgba(255, 255, 255, 0.06)"
      style={styles.card}
    >
      <View style={styles.topRow}>
        {outcome.imageUrl && !imageFailed ? (
          <Image
            source={{ uri: outcome.imageUrl }}
            style={styles.avatar}
            contentFit="cover"
            cachePolicy="memory-disk"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View style={[styles.avatarFallback, { backgroundColor: outcome.color }]}>
            <AppText style={styles.avatarLetter}>
              {outcome.avatarLetter ?? outcome.name.slice(0, 1).toUpperCase()}
            </AppText>
          </View>
        )}

        <View style={styles.infoCol}>
          <AppText style={styles.nameText} numberOfLines={2}>
            {outcome.name}
          </AppText>
          {outcome.volumeUsdFormatted ? (
            <AppText style={styles.volumeText}>{outcome.volumeUsdFormatted} Vol.</AppText>
          ) : null}
        </View>

        <AppText style={styles.probText}>{formatProbability(outcome.probabilityPercent)}</AppText>
      </View>

      <View style={styles.buttonsRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Buy Yes on ${outcome.name} at ${formatCents(yesCents)}`}
          onPress={() => handleSelectSide('yes')}
          style={({ pressed }) => [styles.actionBtn, styles.yesBtn, pressed && styles.pressed]}
        >
          <AppText style={styles.yesBtnText}>Yes • {formatCents(yesCents)}</AppText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Buy No on ${outcome.name} at ${formatCents(noCents)}`}
          onPress={() => handleSelectSide('no')}
          style={({ pressed }) => [styles.actionBtn, styles.noBtn, pressed && styles.pressed]}
        >
          <AppText style={styles.noBtnText}>No • {formatCents(noCents)}</AppText>
        </Pressable>
      </View>
    </AppSquircle>
  );
});

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 12,
    backgroundColor: '#202020',
    borderRadius: 22,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#2A2A2E',
    flexShrink: 0,
  },
  avatarFallback: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarLetter: {
    fontFamily: Fonts.displayBold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    lineHeight: 19,
    color: palette.white,
  },
  volumeText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  probText: {
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yesBtn: {
    backgroundColor: 'rgba(39, 200, 64, 0.16)',
  },
  noBtn: {
    backgroundColor: 'rgba(255, 75, 75, 0.16)',
  },
  yesBtnText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    color: '#27C840',
  },
  noBtnText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    color: '#FF4B4B',
  },
  pressed: {
    opacity: 0.78,
  },
});
