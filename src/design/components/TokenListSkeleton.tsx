import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSkeleton } from './AppSkeleton';

type TokenListSkeletonProps = {
  /** Number of token rows to render. */
  rows?: number;
};

/**
 * Loading skeleton shaped like a token list row (icon · name/ticker · value/mcap)
 * rather than an anonymous block, so the loading state matches the final layout.
 */
export const TokenListSkeleton = memo(function TokenListSkeleton({
  rows = 8,
}: TokenListSkeletonProps) {
  return (
    <View style={styles.container}>
      {Array.from({ length: rows }).map((_, index) => (
        <View key={index} style={styles.row}>
          <AppSkeleton
            isLoading
            layout={[{ key: 'icon', width: 44, height: 44, borderRadius: 14 }]}
          />

          <View style={styles.middle}>
            <AppSkeleton
              isLoading
              layout={[{ key: 'name', width: 130, height: 14, borderRadius: 7 }]}
            />
            <AppSkeleton
              isLoading
              layout={[{ key: 'meta', width: 78, height: 12, borderRadius: 6 }]}
            />
          </View>

          <View style={styles.right}>
            <AppSkeleton
              isLoading
              layout={[{ key: 'value', width: 62, height: 14, borderRadius: 7 }]}
            />
            <AppSkeleton
              isLoading
              layout={[{ key: 'mcap', width: 74, height: 12, borderRadius: 6 }]}
            />
          </View>
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingTop: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  middle: {
    flex: 1,
    gap: 8,
    minWidth: 0,
  },
  right: {
    alignItems: 'flex-end',
    gap: 8,
  },
});
