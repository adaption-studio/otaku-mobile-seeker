import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  SKELETON_BONE_COLOR,
  SKELETON_CARD_BONE_COLOR,
  SkeletonWaveGroup,
  useSkeletonClock,
} from '@/design/components/useSkeletonPulse';

type PredictListSkeletonProps = {
  cards?: number;
};

/** Prediction Markets loading skeleton with static cards and a cascading UI-thread wave rhythm. */
export const PredictListSkeleton = memo(function PredictListSkeleton({
  cards = 3,
}: PredictListSkeletonProps) {
  const clock = useSkeletonClock();

  return (
    <View style={styles.container}>
      {/* Live now header */}
      <SkeletonWaveGroup progress={clock} index={0} style={styles.liveHeaderRow}>
        <View style={[styles.bone, styles.liveTitleBone]} />
        <View style={[styles.bone, styles.seeAllBone]} />
      </SkeletonWaveGroup>

      {/* Horizontal live card preview */}
      <View style={styles.liveRow}>
        {[0, 1].map((idx) => (
          <View key={idx} style={styles.liveCard}>
            <SkeletonWaveGroup progress={clock} index={idx + 1} style={styles.liveCardInner}>
              <View style={styles.liveTop}>
                <View style={[styles.cardBone, styles.circle34]} />
                <View style={[styles.cardBone, styles.liveBadgeBone]} />
              </View>
              <View style={styles.titleStack}>
                <View style={[styles.cardBone, styles.lineLong]} />
                <View style={[styles.cardBone, styles.lineShort]} />
              </View>
              <View style={[styles.cardBone, styles.sparkBone]} />
              <View style={styles.pillRow}>
                <View style={[styles.cardBone, styles.livePillBone]} />
                <View style={[styles.cardBone, styles.livePillBone]} />
              </View>
            </SkeletonWaveGroup>
          </View>
        ))}
      </View>

      {/* Trending header */}
      <SkeletonWaveGroup progress={clock} index={2} style={styles.trendingHeaderRow}>
        <View style={[styles.bone, styles.trendingTitleBone]} />
      </SkeletonWaveGroup>

      {/* Vertical Trending cards */}
      <View style={styles.trendingList}>
        {Array.from({ length: cards }).map((_, index) => (
          <View key={index} style={styles.trendingCard}>
            <SkeletonWaveGroup progress={clock} index={index + 3} style={styles.trendingCardInner}>
              <View style={styles.cardHeader}>
                <View style={[styles.cardBone, styles.avatar40]} />
                <View style={styles.cardHeaderLines}>
                  <View style={[styles.cardBone, styles.lineWide]} />
                  <View style={[styles.cardBone, styles.lineMedium]} />
                </View>
              </View>

              {[0, 1].map((row) => (
                <View key={row} style={styles.outcomeRow}>
                  <View style={[styles.cardBone, styles.outcomeLabelBone]} />
                  <View style={[styles.cardBone, styles.probBone]} />
                  <View style={styles.votePair}>
                    <View style={[styles.cardBone, styles.votePillBone]} />
                    <View style={[styles.cardBone, styles.votePillBone]} />
                  </View>
                </View>
              ))}

              <View style={styles.footerRow}>
                <View style={[styles.cardBone, styles.footerLeftBone]} />
                <View style={[styles.cardBone, styles.footerRightBone]} />
              </View>
            </SkeletonWaveGroup>
          </View>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingTop: 12,
  },
  bone: {
    backgroundColor: SKELETON_BONE_COLOR,
  },
  cardBone: {
    backgroundColor: SKELETON_CARD_BONE_COLOR,
  },
  liveHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  liveTitleBone: {
    width: 108,
    height: 18,
    borderRadius: 9,
  },
  seeAllBone: {
    width: 48,
    height: 14,
    borderRadius: 7,
  },
  liveRow: {
    flexDirection: 'row',
    paddingLeft: 20,
    gap: 12,
    marginBottom: 22,
    overflow: 'hidden',
  },
  liveCard: {
    width: 290,
    padding: 16,
    borderRadius: 22,
    backgroundColor: '#202020',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  liveCardInner: {
    gap: 12,
  },
  liveTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circle34: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  liveBadgeBone: {
    width: 44,
    height: 20,
    borderRadius: 10,
  },
  titleStack: {
    gap: 8,
  },
  lineLong: {
    width: '86%',
    height: 14,
    borderRadius: 7,
  },
  lineShort: {
    width: '54%',
    height: 12,
    borderRadius: 6,
  },
  sparkBone: {
    width: '100%',
    height: 36,
    borderRadius: 10,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  livePillBone: {
    flex: 1,
    height: 36,
    borderRadius: 18,
  },
  trendingHeaderRow: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  trendingTitleBone: {
    width: 96,
    height: 18,
    borderRadius: 9,
  },
  trendingList: {
    paddingHorizontal: 20,
    gap: 12,
  },
  trendingCard: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#202020',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  trendingCardInner: {
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar40: {
    width: 40,
    height: 40,
    borderRadius: 12,
  },
  cardHeaderLines: {
    flex: 1,
    gap: 7,
  },
  lineWide: {
    width: '82%',
    height: 14,
    borderRadius: 7,
  },
  lineMedium: {
    width: '48%',
    height: 12,
    borderRadius: 6,
  },
  outcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  outcomeLabelBone: {
    flex: 1,
    height: 12,
    borderRadius: 6,
  },
  probBone: {
    width: 34,
    height: 12,
    borderRadius: 6,
  },
  votePair: {
    flexDirection: 'row',
    gap: 6,
  },
  votePillBone: {
    width: 50,
    height: 28,
    borderRadius: 14,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  footerLeftBone: {
    width: 72,
    height: 11,
    borderRadius: 5,
  },
  footerRightBone: {
    width: 112,
    height: 11,
    borderRadius: 5,
  },
});
