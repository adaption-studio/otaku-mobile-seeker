import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { TimeframeOption } from '../domain/tokenTypes';

const TIMEFRAMES: TimeframeOption[] = ['1H', '6H', '12H', '24H', '7D', '30D', 'ALL'];

type TokenTimeframeSelectorProps = {
  activeTimeframe: TimeframeOption;
  onSelectTimeframe: (timeframe: TimeframeOption) => void;
};

export const TokenTimeframeSelector = memo(function TokenTimeframeSelector({
  activeTimeframe,
  onSelectTimeframe,
}: TokenTimeframeSelectorProps) {
  return (
    <View style={styles.container}>
      {TIMEFRAMES.map((tf) => {
        const isActive = activeTimeframe === tf;

        return (
          <Pressable
            key={tf}
            accessibilityRole="button"
            accessibilityLabel={`Select timeframe ${tf}`}
            onPress={() => onSelectTimeframe(tf)}
            style={[styles.tab, isActive && styles.tabActive]}
          >
            <AppText style={[styles.tabText, isActive && styles.tabTextActive]}>
              {tf}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 19,
    marginTop: 8,
    marginBottom: 20,
    gap: 4,
  },
  tab: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  tabTextActive: {
    color: palette.white,
  },
});
