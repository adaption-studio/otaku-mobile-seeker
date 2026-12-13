import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppSquircle } from '@/design/components/AppSquircle';
import { useSkeletonPulse } from '@/design/components/useSkeletonPulse';

type PredictListSkeletonProps = {
  cards?: number;
};

const BONE_COLOR = 'rgba(255, 255, 255, 0.10)';

/** Prediction Markets loading skeleton matching the Live carousel + Trending card layout. */
export const PredictListSkeleton = memo(function PredictListSkeleton({
  cards = 3,
}: PredictListSkeletonProps) {
  const pulseStyle = useSkeletonPulse();

  return (
    <Animated.View style={[styles.container, pulseStyle]}>
      {/* Live now header */}
      <View style={styles.liveHeaderRow}>
        <View style={[styles.bone, styles.liveTitleBone]} />
        <View style={[styles.bone, styles.seeAllBone]} />
      </View>

      {/* Horizontal live card preview */}
      <View style={styles.liveRow}>
        {[0, 1].map((idx) => (
          <AppSquircle
            key={idx}
            borderRadius={22}
            borderSmoothing={1}
            backgroundColor="#222222"
            style={styles.liveCard}
          >
            <View style={styles.liveTop}>
              <View style={[styles.bone, styles.circle34]} />
              <View style={[styles.bone, styles.liveBadgeBone]} />
            </View>
            <View style={styles.titleStack}>
              <View style={[styles.bone, styles.lineLong]} />
              <View style={[styles.bone, styles.lineShort]} />
            </View>
            <View style={[styles.bone, styles.sparkBone]} />
            <View style={styles.pillRow}>
              <View style={[styles.bone, styles.livePillBone]} />
              <View style={[styles.bone, styles.livePillBone]} />
            </View>
          </AppSquircle>
        ))}
      </View>

      {/* Trending header */}
      <View style={styles.trendingHeaderRow}>
        <View style={[styles.bone, styles.trendingTitleBone]} />
      </View>

      {/* Vertical Trending cards */}
      <View style={styles.trendingList}>
        {Array.from({ length: cards }).map((_, index) => (
          <AppSquircle
            key={index}
            borderRadius={20}
            borderSmoothing={1}
            backgroundColor="#222222"
            style={styles.trendingCard}
          >
            <View style={styles.cardHeader}>
              <View style={[styles.bone, styles.avatar40]} />
              <View style={styles.cardHeaderLines}>
                <View style={[styles.bone, styles.lineWide]} />
                <View style={[styles.bone, styles.lineMedium]} />
              </View>
            </View>

            {[0, 1].map((row) => (
              <View key={row} style={styles.outcomeRow}>
                <View style={[styles.bone, styles.outcomeLabelBone]} />
                <View style={[styles.bone, styles.probBone]} />
                <View style={styles.votePair}>
                  <View style={[styles.bone, styles.votePillBone]} />
                  <View style={[styles.bone, styles.votePillBone]} />
                </View>
              </View>
            ))}

            <View style={styles.footerRow}>
              <View style={[styles.bone, styles.footerLeftBone]} />
              <View style={[styles.bone, styles.footerRightBone]} />
            </View>
          </AppSquircle>
        ))}
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingTop: 12,
  },
  bone: {
    backgroundColor: BONE_COLOR,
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
