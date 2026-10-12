import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { PredictMarket, PredictOutcome } from '../domain/discoverTypes';

type PredictMarketCardProps = {
  market: PredictMarket;
  onPress: (market: PredictMarket) => void;
};

const DEFAULT_VISIBLE_OUTCOMES = 3;

export const PredictMarketCard = memo(function PredictMarketCard({
  market,
  onPress,
}: PredictMarketCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const hasMoreOutcomes = market.outcomes.length > DEFAULT_VISIBLE_OUTCOMES;

  const displayedOutcomes = isExpanded
    ? market.outcomes
    : market.outcomes.slice(0, DEFAULT_VISIBLE_OUTCOMES);

  const hiddenCount = market.outcomes.length - DEFAULT_VISIBLE_OUTCOMES;

  const toggleExpand = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Prediction market: ${market.title}`}
      onPress={() => onPress(market)}
      style={({ pressed }) => [styles.wrapper, pressed && styles.pressed]}
    >
      <AppSquircle
        borderRadius={20}
        borderSmoothing={1}
        backgroundColor="#202020"
        style={styles.card}
      >
        {/* Header Title & Date */}
        <View style={styles.header}>
          <AppText style={styles.titleText} numberOfLines={2}>
            {market.title}
          </AppText>
        </View>

        {/* Outcomes List */}
        <View style={styles.outcomesList}>
          {displayedOutcomes.map((outcome: PredictOutcome) => {
            const barColor = outcome.iconBgColor ?? palette.brandRed;

            return (
              <View key={outcome.id} style={styles.outcomeRowContainer}>
                <View style={styles.outcomeRow}>
                  {/* Avatar / Symbol */}
                  <AppSquircle
                    borderRadius={12}
                    borderSmoothing={1}
                    backgroundColor={outcome.iconBgColor ?? '#374151'}
                    style={styles.avatar}
                  >
                    <AppText style={styles.avatarLetter}>
                      {outcome.iconLetter ?? outcome.name[0]}
                    </AppText>
                  </AppSquircle>

                  {/* Candidate / Outcome Name */}
                  <AppText style={styles.outcomeName} numberOfLines={1}>
                    {outcome.name}
                  </AppText>

                  {/* Probability Percentage */}
                  <AppText style={styles.probabilityText}>
                    {outcome.probabilityPercent}%
                  </AppText>
                </View>

                {/* Subtle Probability Progress Bar */}
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressBar,
                      {
                        width: `${Math.min(100, Math.max(0, outcome.probabilityPercent))}%`,
                        backgroundColor: barColor,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>

        {/* Expand / Collapse Button if > 3 outcomes */}
        {hasMoreOutcomes && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isExpanded ? 'Collapse outcomes' : `See ${hiddenCount} more outcomes`}
            onPress={toggleExpand}
            style={styles.expandButton}
          >
            <AppText style={styles.expandButtonText}>
              {isExpanded ? 'See less' : `See ${hiddenCount} more`}
            </AppText>
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={14}
              color="rgba(255, 255, 255, 0.60)"
            />
          </Pressable>
        )}
      </AppSquircle>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 14,
  },
  card: {
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  header: {
    marginBottom: 14,
  },
  titleText: {
    fontFamily: Fonts.medium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
  },
  outcomesList: {
    gap: 12,
  },
  outcomeRowContainer: {
    gap: 6,
  },
  outcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    lineHeight: 18,
    color: palette.white,
  },
  outcomeName: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 15,
    lineHeight: 19,
    color: palette.white,
  },
  probabilityText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
  },
  progressTrack: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 2,
    overflow: 'hidden',
    marginLeft: 42,
  },
  progressBar: {
    height: '100%',
    borderRadius: 2,
  },
  expandButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  expandButtonText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.70)',
  },
  pressed: {
    opacity: 0.85,
  },
});
