import { memo, type ReactNode } from 'react';
import type { DimensionValue, StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { SKELETON_BONE_COLOR, useSkeletonPulse } from './useSkeletonPulse';

export type SkeletonLayoutItem = {
  key?: string;
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

export interface AppSkeletonProps {
  isLoading: boolean;
  layout?: SkeletonLayoutItem[];
  containerStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
  boneColor?: string;
  highlightColor?: string;
  animationType?: 'pulse' | string;
  duration?: number;
}

const SkeletonBones = memo(function SkeletonBones({
  layout,
  containerStyle,
  boneColor,
  duration,
}: {
  layout?: SkeletonLayoutItem[];
  containerStyle?: StyleProp<ViewStyle>;
  boneColor: string;
  duration: number;
}) {
  const pulseStyle = useSkeletonPulse(duration);

  if (!layout?.length) {
    return (
      <View style={containerStyle}>
        <Animated.View
          style={[
            {
              width: '100%',
              height: 20,
              borderRadius: 6,
              backgroundColor: boneColor,
            },
            pulseStyle,
          ]}
        />
      </View>
    );
  }

  return (
    <Animated.View style={[containerStyle, pulseStyle]}>
      {layout.map((item, index) => (
        <View
          key={item.key ?? index}
          style={[
            {
              width: item.width ?? '100%',
              height: item.height ?? 20,
              borderRadius: item.borderRadius ?? 6,
              backgroundColor: boneColor,
            },
            item.style,
          ]}
        />
      ))}
    </Animated.View>
  );
});

/**
 * Design-system skeleton using a smooth UI-thread Reanimated sine pulse.
 * Only mounts the Reanimated pulse clock while `isLoading` is true.
 */
export const AppSkeleton = memo(function AppSkeleton({
  isLoading,
  layout,
  containerStyle,
  children,
  boneColor = SKELETON_BONE_COLOR,
  duration = 1_550,
}: AppSkeletonProps) {
  if (!isLoading) {
    return <>{children}</>;
  }

  return (
    <SkeletonBones
      layout={layout}
      containerStyle={containerStyle}
      boneColor={boneColor}
      duration={duration}
    />
  );
});
