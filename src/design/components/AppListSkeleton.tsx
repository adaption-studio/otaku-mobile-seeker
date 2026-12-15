import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { SKELETON_BONE_COLOR, SkeletonWaveGroup, useSkeletonClock } from './useSkeletonPulse';

type AppListSkeletonProps = {
  /** Number of skeleton rows to render. */
  rows?: number;
  /** Height of each row's bone. */
  rowHeight?: number;
  /** Corner radius of each row's bone. */
  borderRadius?: number;
};

/** Generic vertical list loading skeleton with a single synchronized wave rhythm. */
export const AppListSkeleton = memo(function AppListSkeleton({
  rows = 6,
  rowHeight = 56,
  borderRadius = 16,
}: AppListSkeletonProps) {
  const clock = useSkeletonClock();

  return (
    <View style={styles.container}>
      {Array.from({ length: rows }).map((_, index) => (
        <SkeletonWaveGroup key={index} progress={clock} index={index} style={styles.row}>
          <View
            style={[
              styles.bone,
              {
                height: rowHeight,
                borderRadius,
              },
            ]}
          />
        </SkeletonWaveGroup>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  row: {
    width: '100%',
  },
  bone: {
    width: '100%',
    backgroundColor: SKELETON_BONE_COLOR,
  },
});
