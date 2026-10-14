import { memo, useEffect, type ReactNode } from 'react';
import type { DimensionValue, StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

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

type SkeletonBoneProps = {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  backgroundColor: string;
  duration: number;
};

function SkeletonBone({
  width = '100%',
  height = 20,
  borderRadius = 4,
  style,
  backgroundColor,
  duration,
}: SkeletonBoneProps) {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration }),
        withTiming(0.3, { duration })
      ),
      -1,
      true
    );
  }, [duration, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

/** Design-system skeleton using the old mobile app's simple Reanimated pulse. */
export const AppSkeleton = memo(function AppSkeleton({
  isLoading,
  layout,
  containerStyle,
  children,
  boneColor = '#555',
  duration = 1000,
}: AppSkeletonProps) {
  if (!isLoading) {
    return <>{children}</>;
  }

  if (!layout?.length) {
    return (
      <View style={containerStyle}>
        <SkeletonBone backgroundColor={boneColor} duration={duration} />
      </View>
    );
  }

  return (
    <View style={containerStyle}>
      {layout.map((item, index) => (
        <SkeletonBone
          key={item.key ?? index}
          backgroundColor={boneColor}
          borderRadius={item.borderRadius}
          duration={duration}
          height={item.height}
          style={item.style}
          width={item.width}
        />
      ))}
    </View>
  );
});
