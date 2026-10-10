import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { AgentThoughtFace, type AgentFaceVariant } from './AgentThoughtFace';
import { formatAgentBalance } from '../domain/formatters';

type AgentHeroBalanceProps = {
  balanceUsd: number;
  change24hUsd: number;
  change24hPercent: number;
  onPressThought?: () => void;
  thoughtVariant?: AgentFaceVariant;
  autoSwitchVariants?: boolean;
};

export const AgentHeroBalance = memo(function AgentHeroBalance({
  balanceUsd,
  change24hUsd,
  change24hPercent,
  onPressThought,
  thoughtVariant,
  autoSwitchVariants = true,
}: AgentHeroBalanceProps) {
  const isPositive = change24hPercent >= 0;

  const sign = isPositive ? '+' : '';

  const gainColor = isPositive ? '#27C840' : '#FF4B4B';

  const formattedUsdChange = Math.abs(change24hUsd).toFixed(2);

  const formattedChangeStr = `${sign}${change24hPercent.toFixed(2)}%   ($${formattedUsdChange})`;

  return (
    <View style={styles.container}>
      {/* Total Balance & Realistic Alive Face (Figma node 447:2495) */}
      <View style={styles.balanceRow}>
        <AppText style={styles.balanceText} numberOfLines={1}>
          {formatAgentBalance(balanceUsd)}
        </AppText>

        {onPressThought && (
          <AgentThoughtFace
            onPress={onPressThought}
            variant={thoughtVariant}
            autoSwitch={autoSwitchVariants}
            size={38}
          />
        )}
      </View>

      {/* Gain Percentage & Dollar Change (Figma node 447:2496) */}
      <AppText style={[styles.gainText, { color: gainColor }]} numberOfLines={1}>
        {formattedChangeStr}
      </AppText>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 6,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  balanceText: {
    flexShrink: 1,
    fontFamily: Fonts.displayMedium,
    fontSize: 48,
    lineHeight: 56,
    color: '#FFFFFF',
    letterSpacing: -1,
  },
  gainText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 18,
  },
});
