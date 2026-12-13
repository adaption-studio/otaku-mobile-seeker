import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useSkeletonPulse } from '@/design/components/useSkeletonPulse';

type DappListSkeletonProps = {
  rows?: number;
};

const BONE_COLOR = 'rgba(255, 255, 255, 0.10)';

/** Ranked dApp row loading skeleton matching DappListItem geometry. */
export const DappListSkeleton = memo(function DappListSkeleton({
  rows = 8,
}: DappListSkeletonProps) {
  const pulseStyle = useSkeletonPulse();

  return (
    <Animated.View style={[styles.container, pulseStyle]}>
      {Array.from({ length: rows }).map((_, index) => (
        <View key={index} style={styles.row}>
          <View style={styles.rankWrapper}>
            <View style={[styles.bone, styles.rankBone]} />
          </View>

          <View style={[styles.bone, styles.iconBone]} />

          <View style={styles.middle}>
            <View style={[styles.bone, styles.nameBone]} />
            <View style={[styles.bone, styles.categoryBone]} />
          </View>

          <View style={[styles.bone, styles.actionBone]} />
        </View>
      ))}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingTop: 4,
  },
  bone: {
    backgroundColor: BONE_COLOR,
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
