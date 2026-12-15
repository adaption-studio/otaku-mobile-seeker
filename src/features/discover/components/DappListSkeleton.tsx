import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  SKELETON_BONE_COLOR,
  SkeletonWaveGroup,
  useSkeletonClock,
} from '@/design/components/useSkeletonPulse';

type DappListSkeletonProps = {
  rows?: number;
};

/** Ranked dApp row loading skeleton matching DappListItem geometry with a cascading wave rhythm. */
export const DappListSkeleton = memo(function DappListSkeleton({
  rows = 8,
}: DappListSkeletonProps) {
  const clock = useSkeletonClock();

  return (
    <View style={styles.container}>
      {Array.from({ length: rows }).map((_, index) => (
        <SkeletonWaveGroup key={index} progress={clock} index={index} style={styles.row}>
          <View style={styles.rankWrapper}>
            <View style={[styles.bone, styles.rankBone]} />
          </View>

          <View style={[styles.bone, styles.iconBone]} />

          <View style={styles.middle}>
            <View style={[styles.bone, styles.nameBone]} />
            <View style={[styles.bone, styles.categoryBone]} />
          </View>

          <View style={[styles.bone, styles.actionBone]} />
        </SkeletonWaveGroup>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingTop: 4,
  },
  bone: {
    backgroundColor: SKELETON_BONE_COLOR,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  rankWrapper: {
    width: 28,
    alignItems: 'center',
  },
  rankBone: {
    width: 16,
    height: 14,
    borderRadius: 5,
  },
  iconBone: {
    width: 44,
    height: 44,
    borderRadius: 14,
  },
  middle: {
    flex: 1,
    gap: 7,
    minWidth: 0,
  },
  nameBone: {
    width: 132,
    height: 14,
    borderRadius: 7,
  },
  categoryBone: {
    width: 72,
    height: 11,
    borderRadius: 5,
  },
  actionBone: {
    width: 36,
    height: 36,
    borderRadius: 12,
  },
});
