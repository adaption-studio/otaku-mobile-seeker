import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { AgentItem } from '../domain/agentTypes';
import {
  format24hChangeAmount,
  formatAgentBalance,
  formatPercentChange,
  formatUptime,
} from '../domain/formatters';
import { getAgentAvatarAppearance } from '../data/agentAvatarStore';
import { RaccoonAvatar } from './RaccoonAvatar';
import { AgentBalanceChart } from './AgentBalanceChart';

const CALENDAR_ICON = require('@/assets/agent-screen/Notepad-Text Icon.svg');

type AgentCardProps = {
  agent: AgentItem;
  onPress?: (agent: AgentItem) => void;
};

export const AgentCard = memo(function AgentCard({
  agent,
  onPress,
}: AgentCardProps) {
  const isActive = agent.status === 'active';
  const isPositiveGain = agent.change24hPercent >= 0;

  const gainColor = !isActive
    ? 'rgba(255, 255, 255, 0.40)'
    : isPositiveGain
      ? '#27C840'
      : '#FF4B4B';

  const balanceFontSize = agent.balanceUsd >= 100000 ? 26 : 32;
  const avatarAppearance = getAgentAvatarAppearance(agent.id);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Agent ${agent.name}`}
      onPress={() => onPress?.(agent)}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <AppSquircle
        borderRadius={30}
        borderSmoothing={1}
        backgroundColor="#252525"
        style={styles.card}
      >
      {/* Top row: Animated Raccoon Avatar, Agent Name & Status Badge */}
      <View style={styles.topRow}>
        <View style={styles.identityRow}>
          <RaccoonAvatar
            form={avatarAppearance.form}
            color={avatarAppearance.color}
            expression={isActive ? 'idle' : 'sleepy'}
            size={34}
          />
          <AppText style={styles.agentName} numberOfLines={1}>
            {agent.name}
          </AppText>
        </View>

        <View
          style={[
            styles.statusBadge,
            { backgroundColor: isActive ? '#27C840' : '#FEBC2F' },
          ]}
        >
          <AppText style={styles.statusText}>
            {isActive ? 'Active' : 'Stopped'}
          </AppText>
        </View>
      </View>

      {/* Middle row: Balance Chart & Balance Amount (Figma nodes 442:1845, 442:1837) */}
      <View style={styles.middleRow}>
        <View style={styles.chartWrapper}>
          <AgentBalanceChart data={agent.balanceHistory} />
        </View>

        <AppText
          style={[styles.balanceAmount, { fontSize: balanceFontSize }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatAgentBalance(agent.balanceUsd)}
        </AppText>
      </View>

      {/* Bottom row: Uptime, 24h change, price gain (Figma nodes 442:1842, 442:1835, 442:1836, 442:1838) */}
      <View style={styles.bottomRow}>
        <View style={styles.metadataLeft}>
          <Image
            source={CALENDAR_ICON}
            style={styles.calendarIcon}
            contentFit="contain"
          />
          <AppText style={styles.uptimeText}>
            {formatUptime(agent.uptimeDays)}
          </AppText>

          <View style={styles.verticalDivider} />

          <AppText style={styles.changeAmountText}>
            {format24hChangeAmount(agent.change24hUsd, agent.status)} (24h)
          </AppText>
        </View>

        <AppText style={[styles.gainPercentText, { color: gainColor }]}>
          {formatPercentChange(agent.change24hPercent, agent.status)}
        </AppText>
      </View>
    </AppSquircle>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.9,
  },
  card: {
    width: '100%',
    height: 145,
    backgroundColor: '#252525',
    paddingHorizontal: 19,
    paddingTop: 12,
    paddingBottom: 14,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  agentName: {
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 18,
    color: palette.white,
    flex: 1,
    marginRight: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    height: 20,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 9,
    lineHeight: 11,
    color: '#252525',
  },
  middleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chartWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  balanceAmount: {
    fontFamily: Fonts.displayRegular,
    color: palette.white,
    lineHeight: 38,
    textAlign: 'right',
    marginLeft: 12,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metadataLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calendarIcon: {
    width: 18,
    height: 18,
  },
  uptimeText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
    color: palette.white,
  },
  verticalDivider: {
    width: 1,
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.40)',
    borderRadius: 1,
  },
  changeAmountText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 15,
    color: palette.white,
  },
  gainPercentText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
});
