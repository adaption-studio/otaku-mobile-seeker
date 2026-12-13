import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictMarket, PredictOutcome } from '../domain/discoverTypes';
import { PredictMarketAvatar } from './PredictMarketAvatar';

type PredictMarketCardProps = {
  market: PredictMarket;
  onPress?: (market: PredictMarket, targetMarketId?: string) => void;
};

type OutcomeRowItem = {
  key: string;
  targetMarketId: string;
  label: string;
  probabilityPercent: number;
};

function resolveDisplayRows(market: PredictMarket): OutcomeRowItem[] {
  const isBinaryYesNo =
    market.outcomes.length === 2 &&
    market.outcomes[0]?.name.toLowerCase() === 'yes' &&
    market.outcomes[1]?.name.toLowerCase() === 'no';

  if (isBinaryYesNo) {
    const yesOutcome = market.outcomes[0];

    return [
      {
        key: yesOutcome?.id ?? `${market.id}-binary`,
        targetMarketId: yesOutcome?.marketId ?? market.id,
        label: 'Market odds',
        probabilityPercent: yesOutcome?.probabilityPercent ?? 50,
      },
    ];
  }

  return market.outcomes.slice(0, 3).map((outcome: PredictOutcome) => ({
    key: outcome.id,
    targetMarketId: outcome.marketId ?? market.id,
    label: outcome.name,
    probabilityPercent: outcome.probabilityPercent,
  }));
}

type TeamMatchupContentProps = {
  market: PredictMarket;
  onPress?: (market: PredictMarket, targetMarketId?: string) => void;
};

function TeamMatchupContent({ market, onPress }: TeamMatchupContentProps) {
  const teamA = market.outcomes[0];
  const teamB = market.outcomes[1];

  if (!teamA || !teamB) return null;

  const scores = market.scoreText?.split('-').map((s) => s.trim());
  const scoreA = scores?.[0];
  const scoreB = scores?.[1];

  return (
    <View style={styles.teamContainer}>
      <AppText style={styles.teamTitle} numberOfLines={2}>
        {market.title}
      </AppText>

      <View style={styles.scoreboardRow}>
        <View style={styles.teamSide}>
          <PredictMarketAvatar
            category={market.category}
            size={36}
            borderRadius={18}
            fallbackText={teamA.iconLetter ?? teamA.name.slice(0, 2).toUpperCase()}
            fallbackBgColor={teamA.iconBgColor ?? '#3F3F46'}
          />
          {scoreA ? <AppText style={styles.scoreText}>{scoreA}</AppText> : null}
        </View>

        <View style={styles.centerStatus}>
          {market.isLive ? (
            <View style={styles.liveRow}>
              <View style={styles.liveDot} />
              <AppText style={styles.teamLiveLabel}>LIVE</AppText>
            </View>
          ) : null}
          <AppText style={styles.periodText} numberOfLines={1}>
            {market.periodText ?? market.expiryDate}
          </AppText>
        </View>

        <View style={[styles.teamSide, styles.teamSideRight]}>
          {scoreB ? <AppText style={styles.scoreText}>{scoreB}</AppText> : null}
          <PredictMarketAvatar
            category={market.category}
            size={36}
            borderRadius={18}
            fallbackText={teamB.iconLetter ?? teamB.name.slice(0, 2).toUpperCase()}
            fallbackBgColor={teamB.iconBgColor ?? '#DC2626'}
          />
        </View>
      </View>

      <View style={styles.teamNamesRow}>
        <AppText style={styles.teamNameText} numberOfLines={1}>
          {teamA.name}
        </AppText>
        <AppText style={[styles.teamNameText, styles.teamNameRight]} numberOfLines={1}>
          {teamB.name}
        </AppText>
      </View>

      <View style={styles.teamActionRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Pick ${teamA.name} at ${teamA.probabilityPercent} cents`}
          onPress={() => onPress?.(market, teamA.marketId ?? market.id)}
          style={({ pressed }) => [
            styles.teamActionButton,
            styles.teamActionMuted,
            pressed && styles.pressed,
          ]}
        >
          <AppText style={styles.teamActionLabel} numberOfLines={1}>
            {teamA.name} {teamA.probabilityPercent}¢
          </AppText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Pick ${teamB.name} at ${teamB.probabilityPercent} cents`}
          onPress={() => onPress?.(market, teamB.marketId ?? market.id)}
          style={({ pressed }) => [
            styles.teamActionButton,
            styles.teamActionPrimary,
            pressed && styles.pressed,
          ]}
        >
          <AppText style={styles.teamActionLabel} numberOfLines={1}>
            {teamB.name} {teamB.probabilityPercent}¢
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

/** Trending prediction market card supporting multi-outcome events and team matchups. */
export const PredictMarketCard = memo(function PredictMarketCard({
  market,
  onPress,
}: PredictMarketCardProps) {
  if (market.isTeamMarket && market.outcomes.length >= 2) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${market.title} matchup`}
        onPress={() => onPress?.(market, market.outcomes[0]?.marketId ?? market.id)}
        style={({ pressed }) => [styles.pressable, pressed && styles.pressedCard]}
      >
        <AppSquircle
          borderRadius={20}
          borderSmoothing={1}
          backgroundColor="#222222"
          borderWidth={1}
          borderColor="rgba(255, 255, 255, 0.08)"
          style={styles.card}
        >
          <TeamMatchupContent market={market} onPress={onPress} />
        </AppSquircle>
      </Pressable>
    );
  }

  const rows = resolveDisplayRows(market);
  const totalOutcomes = market.outcomesCount ?? market.outcomes.length;
  const hiddenOutcomes = Math.max(0, totalOutcomes - rows.length);
  const showMoreLabel = hiddenOutcomes > 0 && rows.length > 1;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${market.title} prediction market`}
      onPress={() => onPress?.(market, rows[0]?.targetMarketId ?? market.id)}
      style={({ pressed }) => [styles.pressable, pressed && styles.pressedCard]}
    >
      <AppSquircle
        borderRadius={20}
        borderSmoothing={1}
        backgroundColor="#222222"
        borderWidth={1}
        borderColor="rgba(255, 255, 255, 0.08)"
        style={styles.card}
      >
        <View style={styles.headerRow}>
          <PredictMarketAvatar
            imageUrl={market.imageUrl}
            category={market.category}
            size={40}
            borderRadius={12}
          />
          <AppText style={styles.title} numberOfLines={2}>
            {market.title}
          </AppText>
        </View>

        <View style={styles.rowsList}>
          {rows.map((row) => (
            <View key={row.key} style={styles.outcomeRow}>
              <AppText style={styles.outcomeLabel} numberOfLines={1}>
                {row.label}
              </AppText>

              <AppText style={styles.probText}>{row.probabilityPercent}%</AppText>

              <View style={styles.actionPills}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Yes on ${row.label}`}
                  hitSlop={6}
                  onPress={() => onPress?.(market, row.targetMarketId)}
                  style={({ pressed }) => [styles.votePill, styles.yesPill, pressed && styles.pressed]}
                >
                  <AppText style={styles.yesText}>Yes</AppText>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`No on ${row.label}`}
                  hitSlop={6}
                  onPress={() => onPress?.(market, row.targetMarketId)}
                  style={({ pressed }) => [styles.votePill, styles.noPill, pressed && styles.pressed]}
                >
                  <AppText style={styles.noText}>No</AppText>
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.footerRow}>
          <AppText style={styles.footerMeta} numberOfLines={1}>
            {showMoreLabel ? `+${hiddenOutcomes} outcomes` : market.category}
          </AppText>

          <View style={styles.footerRight}>
            {market.volumeUsd ? (
              <AppText style={styles.footerMeta}>{market.volumeUsd} Vol.</AppText>
            ) : null}

            <View style={styles.cadenceRow}>
              <Ionicons name="sync-outline" size={12} color="rgba(255, 255, 255, 0.45)" />
              <AppText style={styles.footerMeta}>
                {market.cadenceLabel ?? market.expiryDate}
              </AppText>
            </View>
          </View>
        </View>
      </AppSquircle>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pressable: {
    width: '100%',
  },
  card: {
    padding: 16,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    flex: 1,
    fontFamily: Fonts.displaySemibold,
    fontSize: 15.5,
    lineHeight: 21,
    color: '#FFFFFF',
  },
  rowsList: {
    gap: 10,
  },
  outcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  outcomeLabel: {
    flex: 1,
    fontFamily: Fonts.displayRegular,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.86)',
  },
  probText: {
    minWidth: 38,
    textAlign: 'right',
    fontFamily: Fonts.displayMedium,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.72)',
    fontVariant: ['tabular-nums'],
  },
  actionPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  votePill: {
    minWidth: 52,
    height: 30,
    borderRadius: 15,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yesPill: {
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
  },
  noPill: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
  },
  yesText: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 12.5,
    color: '#4ADE80',
  },
  noText: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 12.5,
    color: '#F87171',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cadenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  footerMeta: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.45)',
    fontVariant: ['tabular-nums'],
  },
  teamContainer: {
    gap: 12,
  },
  teamTitle: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 15,
    lineHeight: 20,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  scoreboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  teamSide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  teamSideRight: {
    justifyContent: 'flex-end',
  },
  scoreText: {
    fontFamily: Fonts.displayBold,
    fontSize: 22,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  centerStatus: {
    alignItems: 'center',
    gap: 2,
    maxWidth: 120,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ADE80',
  },
  teamLiveLabel: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 11.5,
    color: '#4ADE80',
    letterSpacing: 0.4,
  },
  periodText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.56)',
  },
  teamNamesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  teamNameText: {
    flex: 1,
    fontFamily: Fonts.displayMedium,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  teamNameRight: {
    textAlign: 'right',
  },
  teamActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  teamActionButton: {
    flex: 1,
    height: 42,
    borderRadius: 21,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamActionMuted: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  teamActionPrimary: {
    backgroundColor: '#DC2626',
  },
  teamActionLabel: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 13.5,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.85,
  },
  pressedCard: {
    transform: [{ scale: 0.985 }],
  },
});
