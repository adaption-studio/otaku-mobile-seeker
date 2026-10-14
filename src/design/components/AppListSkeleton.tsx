import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSkeleton } from './AppSkeleton';

type AppListSkeletonProps = {
  /** Number of skeleton rows to render. */
  rows?: number;
  /** Height of each row's bone. */
  rowHeight?: number;
  /** Corner radius of each row's bone. */
  borderRadius?: number;
};

/** Generic vertical list loading skeleton (full-width rows). */
export const AppListSkeleton = memo(function AppListSkeleton({
  rows = 6,
  rowHeight = 56,
  borderRadius = 16,
}: AppListSkeletonProps) {
  return (
    <View style={styles.container}>
      {Array.from({ length: rows }).map((_, index) => (
        <AppSkeleton
          key={index}
          isLoading
          containerStyle={styles.row}
          layout={[{ key: `row-${index}`, width: '100%', height: rowHeight, borderRadius }]}
        />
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
});
