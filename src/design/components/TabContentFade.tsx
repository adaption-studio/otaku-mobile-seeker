import { memo, type ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn } from 'react-native-reanimated';

const CONTENT_FADE_IN = FadeIn.duration(170).easing(Easing.out(Easing.cubic));

type TabContentFadeProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  animate?: boolean;
};

/**
 * GPU-composited opacity entrance for tab panels and skeleton-to-content reveals.
 * Keyed by active tab or content phase so transitions are instant, interruptible,
 * and never show stale previous-tab rows or blank frames.
 */
export const TabContentFade = memo(function TabContentFade({
  children,
  style,
  animate = true,
}: TabContentFadeProps) {
  if (!animate) {
    return <View style={style}>{children}</View>;
  }

  return (
    <Animated.View entering={CONTENT_FADE_IN} style={style}>
      {children}
    </Animated.View>
  );
});
