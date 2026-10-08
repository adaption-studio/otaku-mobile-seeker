import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { formatFullChange, formatPrice } from '../domain/tokenFormatters';

type TokenPriceSectionProps = {
  priceUsd: number;
  changePercent: number;
  changeAmountUsd: number;
};

export const TokenPriceSection = memo(function TokenPriceSection({
  priceUsd,
  changePercent,
  changeAmountUsd,
}: TokenPriceSectionProps) {
  const isPositive = changePercent >= 0;
  const changeColor = isPositive ? '#27C840' : '#FF4B4B';

  return (
    <View style={styles.container}>
      <AppText style={styles.priceText} numberOfLines={1}>
        {formatPrice(priceUsd)}
      </AppText>

      <AppText style={[styles.changeText, { color: changeColor }]} numberOfLines={1}>
        {formatFullChange(changePercent, changeAmountUsd)}
      </AppText>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 22,
    marginTop: 10,
    marginBottom: 14,
    gap: 4,
  },
  priceText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 48,
    lineHeight: 56,
    color: palette.white,
    letterSpacing: -0.5,
  },
  changeText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    lineHeight: 18,
  },
});
