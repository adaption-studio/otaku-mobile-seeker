import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { SKELETON_BONE_COLOR, SkeletonWaveGroup, useSkeletonClock } from './useSkeletonPulse';

type TokenListSkeletonProps = {
  /** Number of token rows to render. */
  rows?: number;
  /** Render the leading rank column skeleton to match ranked lists. */
  showRank?: boolean;
};

/**
 * Synchronized staggered-wave token list skeleton (1 UI-thread clock for all rows).
 */
export const TokenListSkeleton = memo(function TokenListSkeleton({
  rows = 8,
  showRank = false,
}: TokenListSkeletonProps) {
  const clock = useSkeletonClock();

  return (
    <View style={styles.container}>
      {Array.from({ length: rows }).map((_, index) => (
        <SkeletonWaveGroup key={index} progress={clock} index={index} style={styles.row}>
          {showRank ? <View style={[styles.bone, styles.rankBone]} /> : null}

          <View style={[styles.bone, styles.iconBone]} />

          <View style={styles.middle}>
            <View style={[styles.bone, styles.nameBone]} />
            <View style={[styles.bone, styles.metaBone]} />
          </View>

          <View style={styles.right}>
            <View style={[styles.bone, styles.valueBone]} />
            <View style={[styles.bone, styles.mcapBone]} />
          </View>
        </SkeletonWaveGroup>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingTop: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 10,
  },
  bone: {
    backgroundColor: SKELETON_BONE_COLOR,
  },
  rankBone: {
    width: 14,
    height: 14,
    borderRadius: 4,
  },
  iconBone: {
    width: 44,
    height: 44,
    borderRadius: 14,
  },
  middle: {
    flex: 1,
    gap: 8,
    minWidth: 0,
  },
  nameBone: {
    width: 130,
    height: 14,
    borderRadius: 7,
  },
  metaBone: {
    width: 78,
    height: 12,
    borderRadius: 6,
  },
  right: {
    alignItems: 'flex-end',
    gap: 8,
  },
  valueBone: {
    width: 62,
    height: 14,
    borderRadius: 7,
  },
  mcapBone: {
    width: 74,
    height: 12,
    borderRadius: 6,
  },
});
