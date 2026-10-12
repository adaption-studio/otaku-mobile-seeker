import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

type PredictAboutMarketProps = {
  description: string;
  volume24hUsd: string;
  disclaimer?: string;
};

export const PredictAboutMarket = memo(function PredictAboutMarket({
  description,
  volume24hUsd,
  disclaimer,
}: PredictAboutMarketProps) {
  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <AppText style={styles.titleText}>About this Market</AppText>
        <Ionicons name="chevron-forward" size={16} color="rgba(255, 255, 255, 0.6)" />
      </View>

      <AppText style={styles.descriptionText}>{description}</AppText>

      <View style={styles.volumeRow}>
        <AppText style={styles.volumeLabel}>24h Volume</AppText>
        <AppText style={styles.volumeValue}>{volume24hUsd}</AppText>
      </View>

      {disclaimer ? (
        <View style={styles.disclaimerBox}>
          <Ionicons name="information-circle-outline" size={15} color="rgba(255, 255, 255, 0.5)" />
          <AppText style={styles.disclaimerText}>{disclaimer}</AppText>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    marginTop: 14,
    marginBottom: 100, // padding for sticky bottom bar
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 10,
  },
  titleText: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: palette.white,
  },
  descriptionText: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: 'rgba(255, 255, 255, 0.75)',
    marginBottom: 16,
  },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  volumeLabel: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  volumeValue: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    color: palette.white,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 12,
  },
  disclaimerText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.55)',
    flex: 1,
  },
});
