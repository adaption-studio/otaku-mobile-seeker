import { memo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Skeleton, { type ISkeletonProps } from 'react-native-reanimated-skeleton';

export type SkeletonLayoutItem = NonNullable<ISkeletonProps['layout']>[number];

export interface AppSkeletonProps extends Partial<ISkeletonProps> {
  isLoading: boolean;
  layout?: SkeletonLayoutItem[];
  containerStyle?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Design-system loading skeleton powered by react-native-reanimated-skeleton.
 * Adheres to dark theme tokens with smooth pulse or shiver animations.
 */
export const AppSkeleton = memo(function AppSkeleton({
  isLoading,
  layout,
  containerStyle,
  children,
  boneColor = 'rgba(255, 250, 242, 0.06)',
  highlightColor = 'rgba(255, 250, 242, 0.14)',
  animationType = 'pulse',
  duration = 1000,
  ...rest
}: AppSkeletonProps) {
  return (
    <Skeleton
      isLoading={isLoading}
      layout={layout}
      containerStyle={containerStyle}
      boneColor={boneColor}
      highlightColor={highlightColor}
      animationType={animationType}
      duration={duration}
      {...rest}
    >
      {children}
    </Skeleton>
  );
});
