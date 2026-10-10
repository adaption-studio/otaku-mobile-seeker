import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export type AgentFaceExpression = 'thoughtful' | 'happy' | 'playful';

export type AgentFaceVariant =
  | 'purple'
  | 'green'
  | 'pink'
  | AgentFaceExpression;

export const AGENT_EXPRESSIONS: AgentFaceExpression[] = [
  'thoughtful',
  'happy',
  'playful',
];

// Single signature color for the face
export const AGENT_FACE_COLOR = '#8B5CF6';

export type AgentThoughtFaceProps = {
  onPress: () => void;
  variant?: AgentFaceVariant;
  color?: string;
  autoSwitch?: boolean;
  switchIntervalMs?: number;
  size?: number;
};

const mapVariantToExpression = (
  variant?: AgentFaceVariant,
): AgentFaceExpression => {
  if (variant === 'green' || variant === 'happy') {
    return 'happy';
  }

  if (variant === 'pink' || variant === 'playful') {
    return 'playful';
  }

  return 'thoughtful';
};

export const AgentThoughtFace = memo(function AgentThoughtFace({
  onPress,
  variant,
  color = AGENT_FACE_COLOR,
  autoSwitch = true,
  switchIntervalMs = 5000,
  size = 38,
}: AgentThoughtFaceProps) {
  // Active expression state (cycles through thoughtful -> happy -> playful)
  const [activeExpression, setActiveExpression] = useState<AgentFaceExpression>(
    () => mapVariantToExpression(variant),
  );

  // Head turn in 3D perspective (yaw: looking left & right)
  const turnY = useSharedValue(0);

  // Parallax feature shift (eyes & mouth slide slightly when head turns)
  const parallaxX = useSharedValue(0);

  // Head nod in 3D perspective (pitch: nodding up & down)
  const nodX = useSharedValue(0);

  const nodY = useSharedValue(0);

  // Dynamic smile expression (mouth widens into a warmer smile)
  const smileProgress = useSharedValue(0);

  // Natural biological eye blink (squishes eyes vertically)
  const eyeScaleY = useSharedValue(1);

  // Eyebrow curiosity raise
  const eyebrowLift = useSharedValue(0);

  // Interactive touch spring
  const pressScale = useSharedValue(1);

  // Crossfade opacities for distinct facial features on the single-color face
  const eyebrowOpacity = useSharedValue(
    mapVariantToExpression(variant) === 'thoughtful' ? 1 : 0,
  );

  const winkOpacity = useSharedValue(
    mapVariantToExpression(variant) === 'playful' ? 1 : 0,
  );

  const regularLeftEyeOpacity = useSharedValue(
    mapVariantToExpression(variant) === 'playful' ? 0 : 1,
  );

  const happyMouthOpacity = useSharedValue(
    mapVariantToExpression(variant) === 'happy' ? 1 : 0,
  );

  const curvedMouthOpacity = useSharedValue(
    mapVariantToExpression(variant) === 'happy' ? 0 : 1,
  );

  // Update activeExpression if controlled variant prop changes
  useEffect(() => {
    if (variant) {
      setActiveExpression(mapVariantToExpression(variant));
    }
  }, [variant]);

  // Automatic periodic expression switching
  useEffect(() => {
    if (!autoSwitch) {
      return;
    }

    const timer = setInterval(() => {
      setActiveExpression((current) => {
        const currentIndex = AGENT_EXPRESSIONS.indexOf(current);

        const nextIndex = (currentIndex + 1) % AGENT_EXPRESSIONS.length;

        return AGENT_EXPRESSIONS[nextIndex];
      });
    }, switchIntervalMs);

    return () => clearInterval(timer);
  }, [autoSwitch, switchIntervalMs]);

  // Crossfade facial features smoothly when activeExpression changes
  useEffect(() => {
    eyebrowOpacity.value = withTiming(
      activeExpression === 'thoughtful' ? 1 : 0,
      { duration: 350 },
    );

    winkOpacity.value = withTiming(
      activeExpression === 'playful' ? 1 : 0,
      { duration: 350 },
    );

    regularLeftEyeOpacity.value = withTiming(
      activeExpression === 'playful' ? 0 : 1,
      { duration: 350 },
    );

    happyMouthOpacity.value = withTiming(
      activeExpression === 'happy' ? 1 : 0,
      { duration: 350 },
    );

    curvedMouthOpacity.value = withTiming(
      activeExpression === 'happy' ? 0 : 1,
      { duration: 350 },
    );
  }, [
    activeExpression,
    eyebrowOpacity,
    winkOpacity,
    regularLeftEyeOpacity,
    happyMouthOpacity,
    curvedMouthOpacity,
  ]);

  // Lifelike character animations: blinking, turning, nodding, smiling
  useEffect(() => {
    // 1. Natural eye blinking: periodic blink + occasional quick double-flutter
    eyeScaleY.value = withRepeat(
      withSequence(
        withDelay(
          2800,
          withTiming(0.08, { duration: 65, easing: Easing.linear }),
        ),
        withTiming(1, { duration: 80, easing: Easing.linear }),
        withDelay(
          120,
          withTiming(0.08, { duration: 55, easing: Easing.linear }),
        ),
        withTiming(1, { duration: 75, easing: Easing.linear }),
      ),
      -1,
    );

    // 2. Realistic head turning: turns to look left, pauses, centers, looks right, pauses
    turnY.value = withRepeat(
      withSequence(
        withDelay(
          1200,
          withTiming(-16, {
            duration: 650,
            easing: Easing.inOut(Easing.cubic),
          }),
        ),
        withDelay(
          1400,
          withTiming(0, {
            duration: 550,
            easing: Easing.inOut(Easing.cubic),
          }),
        ),
        withDelay(
          1800,
          withTiming(14, {
            duration: 650,
            easing: Easing.inOut(Easing.cubic),
          }),
        ),
        withDelay(
          1200,
          withTiming(0, {
            duration: 550,
            easing: Easing.inOut(Easing.cubic),
          }),
        ),
      ),
      -1,
    );

    // Parallax depth: features shift slightly in direction of head turn
    parallaxX.value = withRepeat(
      withSequence(
        withDelay(
          1200,
          withTiming(-1.8, {
            duration: 650,
            easing: Easing.inOut(Easing.cubic),
          }),
        ),
        withDelay(
          1400,
          withTiming(0, {
            duration: 550,
            easing: Easing.inOut(Easing.cubic),
          }),
        ),
        withDelay(
          1800,
          withTiming(1.5, {
            duration: 650,
            easing: Easing.inOut(Easing.cubic),
          }),
        ),
        withDelay(
          1200,
          withTiming(0, {
            duration: 550,
            easing: Easing.inOut(Easing.cubic),
          }),
        ),
      ),
      -1,
    );

    // 3. Realistic friendly nod: gentle head nod down and rebound
    nodX.value = withRepeat(
      withSequence(
        withDelay(
          3600,
          withTiming(15, {
            duration: 250,
            easing: Easing.out(Easing.quad),
          }),
        ),
        withTiming(-5, {
          duration: 200,
          easing: Easing.inOut(Easing.quad),
        }),
        withTiming(0, {
          duration: 180,
          easing: Easing.out(Easing.quad),
        }),
      ),
      -1,
    );

    nodY.value = withRepeat(
      withSequence(
        withDelay(
          3600,
          withTiming(2.2, {
            duration: 250,
            easing: Easing.out(Easing.quad),
          }),
        ),
        withTiming(-0.8, {
          duration: 200,
          easing: Easing.inOut(Easing.quad),
        }),
        withTiming(0, {
          duration: 180,
          easing: Easing.out(Easing.quad),
        }),
      ),
      -1,
    );

    // 4. Realistic smile: widens into a warm smile during nod, then settles
    smileProgress.value = withRepeat(
      withSequence(
        withDelay(
          3600,
          withTiming(1, {
            duration: 280,
            easing: Easing.out(Easing.quad),
          }),
        ),
        withDelay(
          1100,
          withTiming(0, {
            duration: 600,
            easing: Easing.inOut(Easing.sin),
          }),
        ),
      ),
      -1,
    );

    // Eyebrow lift during smile/curiosity
    eyebrowLift.value = withRepeat(
      withSequence(
        withDelay(
          3600,
          withTiming(-1.6, {
            duration: 240,
            easing: Easing.out(Easing.quad),
          }),
        ),
        withDelay(
          1100,
          withTiming(0, {
            duration: 500,
            easing: Easing.inOut(Easing.sin),
          }),
        ),
      ),
      -1,
    );
  }, [
    eyeScaleY,
    turnY,
    parallaxX,
    nodX,
    nodY,
    smileProgress,
    eyebrowLift,
  ]);

  const animatedHeadStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 400 },
      { translateY: nodY.value },
      { rotateY: `${turnY.value}deg` },
      { rotateX: `${nodX.value}deg` },
      { scale: pressScale.value },
    ],
  }));

  const animatedFeaturesStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: parallaxX.value }],
  }));

  const animatedEyesStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: eyeScaleY.value }],
  }));

  const animatedEyebrowWrapperStyle = useAnimatedStyle(() => ({
    opacity: eyebrowOpacity.value,
    transform: [{ translateY: eyebrowLift.value }],
  }));

  const animatedWinkStyle = useAnimatedStyle(() => ({
    opacity: winkOpacity.value,
  }));

  const animatedRegularLeftEyeStyle = useAnimatedStyle(() => ({
    opacity: regularLeftEyeOpacity.value,
  }));

  const animatedHappyMouthStyle = useAnimatedStyle(() => ({
    opacity: happyMouthOpacity.value,
    transform: [
      { scaleX: 1 + smileProgress.value * 0.22 },
      { translateY: -smileProgress.value * 0.8 },
    ],
  }));

  const animatedCurvedMouthStyle = useAnimatedStyle(() => ({
    opacity: curvedMouthOpacity.value,
    transform: [
      { scaleX: 1 + smileProgress.value * 0.22 },
      { translateY: -smileProgress.value * 0.8 },
    ],
  }));

  const handlePressIn = () => {
    pressScale.value = withSpring(0.9, { damping: 12, stiffness: 220 });

    nodX.value = withTiming(16, { duration: 150 });

    smileProgress.value = withTiming(1, { duration: 150 });
  };

  const handlePressOut = () => {
    pressScale.value = withSpring(1.0, { damping: 10, stiffness: 240 });

    nodX.value = withTiming(0, { duration: 200 });
  };

  const handlePress = () => {
    if (autoSwitch) {
      // Advance to next expression on press as well
      setActiveExpression((current) => {
        const currentIndex = AGENT_EXPRESSIONS.indexOf(current);

        const nextIndex = (currentIndex + 1) % AGENT_EXPRESSIONS.length;

        return AGENT_EXPRESSIONS[nextIndex];
      });
    }

    onPress();
  };

  const scaleRatio = size / 38;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Agent thought face (${activeExpression})`}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={styles.touchArea}
    >
      <Animated.View
        style={[
          styles.headCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
          },
          animatedHeadStyle,
        ]}
      >
        <Animated.View
          style={[
            styles.featuresContainer,
            { width: size, height: size },
            animatedFeaturesStyle,
          ]}
        >
          {/* Eyebrow for thoughtful expression: smoothly fades in/out */}
          <Animated.View
            style={[
              styles.eyebrowArc,
              {
                top: 9 * scaleRatio,
                left: 10 * scaleRatio,
                width: 7 * scaleRatio,
                height: 4 * scaleRatio,
                borderTopWidth: 2 * scaleRatio,
              },
              animatedEyebrowWrapperStyle,
            ]}
          />

          {/* Eyes (natural blinking) */}
          <Animated.View
            style={[
              styles.eyesRow,
              {
                top: 15 * scaleRatio,
                paddingHorizontal: 11 * scaleRatio,
              },
              animatedEyesStyle,
            ]}
          >
            {/* Left Eye spot: smoothly crossfades between circular dot and wink */}
            <View
              style={{
                width: 6.5 * scaleRatio,
                height: 4.5 * scaleRatio,
                justifyContent: 'center',
              }}
            >
              <Animated.View
                style={[
                  styles.eyeDot,
                  {
                    width: 4.5 * scaleRatio,
                    height: 4.5 * scaleRatio,
                    borderRadius: 2.25 * scaleRatio,
                  },
                  animatedRegularLeftEyeStyle,
                ]}
              />

              <Animated.View
                style={[
                  styles.winkEye,
                  {
                    position: 'absolute',
                    width: 6.5 * scaleRatio,
                    height: 3.5 * scaleRatio,
                    borderTopWidth: 2 * scaleRatio,
                  },
                  animatedWinkStyle,
                ]}
              />
            </View>

            {/* Circular right eye */}
            <View
              style={[
                styles.eyeDot,
                {
                  width: 4.5 * scaleRatio,
                  height: 4.5 * scaleRatio,
                  borderRadius: 2.25 * scaleRatio,
                },
              ]}
            />
          </Animated.View>

          {/* Mouth: smoothly crossfades between curved smile and happy open smile */}
          <View
            style={[
              styles.mouthContainer,
              { top: 22 * scaleRatio },
            ]}
          >
            <Animated.View
              style={[
                styles.curvedSmile,
                {
                  width: 14 * scaleRatio,
                  height: 7 * scaleRatio,
                  borderBottomWidth: 2.2 * scaleRatio,
                  borderLeftWidth: 1.6 * scaleRatio,
                  borderRightWidth: 1.6 * scaleRatio,
                  borderBottomLeftRadius: 7 * scaleRatio,
                  borderBottomRightRadius: 7 * scaleRatio,
                },
                animatedCurvedMouthStyle,
              ]}
            />

            <Animated.View
              style={[
                styles.greenOpenSmile,
                {
                  position: 'absolute',
                  width: 13 * scaleRatio,
                  height: 6.5 * scaleRatio,
                  borderBottomLeftRadius: 6 * scaleRatio,
                  borderBottomRightRadius: 6 * scaleRatio,
                },
                animatedHappyMouthStyle,
              ]}
            />
          </View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  touchArea: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  headCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  featuresContainer: {
    position: 'absolute',
    alignItems: 'center',
  },
  eyebrowArc: {
    position: 'absolute',
    borderTopColor: '#FFFFFF',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  eyesRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyeDot: {
    backgroundColor: '#FFFFFF',
  },
  winkEye: {
    borderTopColor: '#FFFFFF',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  mouthContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  curvedSmile: {
    borderBottomColor: '#FFFFFF',
    borderLeftColor: '#FFFFFF',
    borderRightColor: '#FFFFFF',
  },
  greenOpenSmile: {
    backgroundColor: '#FFFFFF',
  },
});
