import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { AgentActivityItem } from '../domain/agentTypes';

type AgentActivityRowProps = {
  item: AgentActivityItem;
};

export const AgentActivityRow = memo(function AgentActivityRow({
  item,
}: AgentActivityRowProps) {
  const getIconName = () => {
    switch (item.type) {
      case 'swap':
        return 'swap-horizontal';
      case 'buy':
        return 'arrow-down';
      case 'sell':
        return 'arrow-up';
      case 'rebalance':
        return 'pie-chart-outline';
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        <View style={styles.iconCircle}>
          <Ionicons name={getIconName()} size={18} color="#27C840" />
        </View>

        <View style={styles.info}>
          <AppText style={styles.description} numberOfLines={1}>
            {item.description}
          </AppText>
          <AppText style={styles.timestamp}>
            {item.timestamp}
          </AppText>
        </View>
      </View>

      <View style={styles.rightSection}>
        <AppText style={styles.amount}>
          {item.amountUsd}
        </AppText>
        <View style={styles.statusPill}>
          <AppText style={styles.statusText}>
            {item.status}
          </AppText>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 10,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(39, 200, 64, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    gap: 3,
    flex: 1,
  },
  description: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  timestamp: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  rightSection: {
    alignItems: 'flex-end',
    gap: 3,
  },
  amount: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  statusPill: {
    backgroundColor: 'rgba(39, 200, 64, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 10,
    color: '#27C840',
    textTransform: 'capitalize',
  },
});
