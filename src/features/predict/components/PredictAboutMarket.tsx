import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

type PredictAboutMarketProps = {
  description: string;
  volume24hUsd: string;
  resolutionDateStr?: string;
  providerLabel?: string;
  disclaimer?: string;
};

export const PredictAboutMarket = memo(function PredictAboutMarket({
  description,
  volume24hUsd,
  resolutionDateStr,
  providerLabel = 'Otaku Markets',
  disclaimer,
}: PredictAboutMarketProps) {
  return (
    <View style={styles.container}>
      <AppSquircle
        borderRadius={24}
        borderSmoothing={1}
        backgroundColor="#202020"
        borderWidth={1}
        borderColor="rgba(255, 255, 255, 0.06)"
        style={styles.card}
      >
        <View style={styles.metaTable}>
          <View style={styles.metaRow}>
            <View style={styles.metaLeft}>
              <Ionicons name="bar-chart-outline" size={16} color="rgba(255, 255, 255, 0.55)" />
              <AppText style={styles.metaLabel}>Volume</AppText>
            </View>
            <AppText style={styles.metaValue}>{volume24hUsd}</AppText>
          </View>

          {resolutionDateStr ? (
            <View style={styles.metaRow}>
              <View style={styles.metaLeft}>
                <Ionicons name="time-outline" size={16} color="rgba(255, 255, 255, 0.55)" />
                <AppText style={styles.metaLabel}>End date</AppText>
              </View>
              <AppText style={styles.metaValue}>{resolutionDateStr}</AppText>
            </View>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.metaLeft}>
              <Ionicons name="business-outline" size={16} color="rgba(255, 255, 255, 0.55)" />
              <AppText style={styles.metaLabel}>Resolution source</AppText>
            </View>
            <AppText style={styles.providerValue}>{providerLabel}</AppText>
          </View>
        </View>
      </AppSquircle>

      <AppSquircle
        borderRadius={24}
        borderSmoothing={1}
        backgroundColor="#202020"
        borderWidth={1}
        borderColor="rgba(255, 255, 255, 0.06)"
        style={styles.card}
      >
        <View style={styles.rulesWrap}>
          <AppText style={styles.rulesTitle}>Resolution Rules</AppText>
          <AppText style={styles.rulesText}>{description}</AppText>
          {disclaimer && disclaimer.trim().length > 0 && disclaimer.trim() !== description.trim() ? (
            <AppText style={styles.disclaimerText}>{disclaimer}</AppText>
          ) : null}
        </View>
      </AppSquircle>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 19,
    gap: 14,
  },
  card: {
    backgroundColor: '#202020',
    borderRadius: 24,
  },
  metaTable: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 14,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metaLabel: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  metaValue: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14.5,
    color: palette.white,
  },
  providerValue: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14.5,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  rulesWrap: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 8,
  },
  rulesTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: palette.white,
  },
  rulesText: {
    fontFamily: Fonts.regular,
    fontSize: 14.5,
    lineHeight: 21,
    color: 'rgba(255, 255, 255, 0.82)',
  },
  disclaimerText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.5)',
  },
});
