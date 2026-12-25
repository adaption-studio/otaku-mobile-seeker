import {
  Canvas,
  Circle,
  Group,
  Image as SkiaImage,
  ImageShader,
  Path,
  Rect,
  RoundedRect,
  Shader,
  Skia,
  useImage,
} from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';

import {
  DEFAULT_AGENT_COLOR,
  DEFAULT_AGENT_FORM,
  type RaccoonExpression,
  type RaccoonForm,
} from '../data/agentStrategies';
import { hueOfHex, satOfHex } from '../data/raccoonColorMath';

const FORM_BODY_SOURCES = {
  squircle: require('@/assets/raccoon/squircle.png'),
  boxy: require('@/assets/raccoon/boxy.png'),
  roundy: require('@/assets/raccoon/roundy.png'),
  wide: require('@/assets/raccoon/wide.png'),
  cloud: require('@/assets/raccoon/cloud.png'),
} as const;

const FORM_TAIL_SOURCES = {
  squircle: require('@/assets/raccoon/squircle-tail.png'),
  boxy: require('@/assets/raccoon/boxy-tail.png'),
  roundy: require('@/assets/raccoon/roundy-tail.png'),
  wide: require('@/assets/raccoon/wide-tail.png'),
  cloud: require('@/assets/raccoon/cloud-tail.png'),
} as const;

const FORM_EYES: Readonly<Record<RaccoonForm, readonly [readonly [number, number], readonly [number, number]]>> = {
  squircle: [[225, 304], [351, 304]],
  boxy: [[213, 309], [339, 310]],
  roundy: [[222, 316], [348, 316]],
  wide: [[234, 306], [373, 306]],
  cloud: [[248, 320], [360, 320]],
};

const EYE_CREAM = '#FEE8CC';

const TAP_REACTIONS: readonly RaccoonExpression[] = ['happy', 'wink', 'hearts', 'sparkles'];

/**
 * GPU tone-on-tone HSL recolor shader mirroring `raccoon-rig.js`.
 * Executes in <0.1ms on GPU instead of a 409,600-pixel JS CPU loop.
 */
const RACCOON_RECOLOR_SKSL = `
uniform shader u_image;
uniform float u_hue;
uniform float u_sat;

half4 main(float2 pos) {
  half4 tex = u_image.eval(pos);
  if (tex.a < 0.04) {
    return tex;
  }
  float alpha = max(float(tex.a), 0.0001);
  float3 rgb = clamp(float3(tex.rgb) / alpha, 0.0, 1.0);
  float mx = max(rgb.r, max(rgb.g, rgb.b));
  float mn = min(rgb.r, min(rgb.g, rgb.b));
  if (mx - mn < 0.15) {
    return tex;
  }
  float l = (mx + mn) * 0.5;
  float denom = max(1.0 - abs(2.0 * l - 1.0), 0.0001);
  float s = ((mx - mn) / denom) * u_sat;
  float c = (1.0 - abs(2.0 * l - 1.0)) * s;
  float h60 = u_hue / 60.0;
  float x = c * (1.0 - abs(mod(h60, 2.0) - 1.0));
  float m = l - c * 0.5;
  float3 outRgb;
  if (u_hue < 60.0) {
    outRgb = float3(c, x, 0.0);
  } else if (u_hue < 120.0) {
    outRgb = float3(x, c, 0.0);
  } else if (u_hue < 180.0) {
    outRgb = float3(0.0, c, x);
  } else if (u_hue < 240.0) {
    outRgb = float3(0.0, x, c);
  } else if (u_hue < 300.0) {
    outRgb = float3(x, 0.0, c);
  } else {
    outRgb = float3(c, 0.0, x);
  }
  float3 finalRgb = clamp(outRgb + m, 0.0, 1.0) * alpha;
  return half4(half3(finalRgb), tex.a);
}
`;

const RECOLOR_EFFECT = Skia.RuntimeEffect.Make(RACCOON_RECOLOR_SKSL);

function buildHeartPath(cx: number, cy: number): string {
  const parts: string[] = [];

  for (let a = 0; a < 360; a += 12) {
    const t = (a * Math.PI) / 180;
    const hx = 16 * Math.sin(t) ** 3;
    const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const x = cx + hx * 1.85;
    const y = cy - hy * 1.85 + 4;
    parts.push(`${a === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  parts.push('Z');

  return parts.join(' ');
}

function buildSparklePath(cx: number, cy: number): string {
  const parts: string[] = [];

  for (let a = 0; a < 360; a += 12) {
    const t = (a * Math.PI) / 180;
    const r = 17 + 17 * Math.abs(Math.cos(2 * t)) ** 1.8;
    const x = cx + r * Math.cos(t + Math.PI / 4);
    const y = cy + r * Math.sin(t + Math.PI / 4);
    parts.push(`${a === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  parts.push('Z');

  return parts.join(' ');
}

function buildArcPath(cx: number, cy: number, happy: boolean): string {
  const parts: string[] = [];

  if (happy) {
    for (let a = 180; a >= 0; a -= 15) {
      const t = (a * Math.PI) / 180;
      const x = cx + 26 * Math.cos(t);
      const y = cy + 6 - 24 * Math.sin(t);
      parts.push(`${a === 180 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
  } else {
    for (let a = 15; a <= 165; a += 15) {
      const t = (a * Math.PI) / 180;
      const x = cx + 26 * Math.cos(t);
      const y = cy - 4 + 20 * Math.sin(t);
      parts.push(`${a === 15 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
  }

  return parts.join(' ');
}

export interface RaccoonAvatarProps {
  form?: RaccoonForm;
  color?: string;
  expression?: RaccoonExpression;
  size?: number;
  interactive?: boolean;
  animated?: boolean;
}

export const RaccoonAvatar = memo(function RaccoonAvatar({
  form = DEFAULT_AGENT_FORM,
  color = DEFAULT_AGENT_COLOR,
  expression = 'idle',
  size = 64,
  interactive = false,
  animated = true,
}: RaccoonAvatarProps) {
  const bodyImage = useImage(FORM_BODY_SOURCES[form]);
  const tailImage = useImage(FORM_TAIL_SOURCES[form]);

  const [tapExpression, setTapExpression] = useState<RaccoonExpression | null>(null);
  const tapIndexRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeExpression = tapExpression ?? expression;

  const scaleBounce = useSharedValue(1);
  const clock = useSharedValue(0);

  const isExcited =
    activeExpression === 'happy' ||
    activeExpression === 'sparkles' ||
    activeExpression === 'hearts';

  const excitedFlag = useSharedValue(isExcited ? 1 : 0);

  useEffect(() => {
    excitedFlag.value = isExcited ? 1 : 0;
  }, [excitedFlag, isExcited]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== null) {
        clearTimeout(tapTimerRef.current);
      }
    };
  }, []);

  useFrameCallback((info) => {
    if (!animated) return;
    const dt = Math.min(0.05, (info.timeSincePreviousFrame ?? 16.6) / 1000);
    clock.value += dt;
  }, animated);

  const handleTap = useCallback(() => {
    if (!interactive) return;

    const next = TAP_REACTIONS[tapIndexRef.current % TAP_REACTIONS.length] ?? 'happy';
    tapIndexRef.current += 1;
    setTapExpression(next);

    scaleBounce.value = withSequence(
      withSpring(0.92, { damping: 14, stiffness: 420 }),
      withSpring(1.06, { damping: 12, stiffness: 320 }),
      withSpring(1, { damping: 18, stiffness: 260 }),
    );

    if (tapTimerRef.current !== null) {
      clearTimeout(tapTimerRef.current);
    }

    tapTimerRef.current = setTimeout(() => {
      setTapExpression(null);
      tapTimerRef.current = null;
    }, 1500);
  }, [interactive, scaleBounce]);

  const hue = useMemo(() => hueOfHex(color), [color]);
  const sat = useMemo(() => satOfHex(color), [color]);
  const shaderUniforms = useMemo(() => ({ u_hue: hue, u_sat: sat }), [hue, sat]);

  const canvasScale = size / 640;
  const eyes = FORM_EYES[form];
  const leftEye = eyes[0];
  const rightEye = eyes[1];

  const bodyTransform = useDerivedValue(() => {
    const t = clock.value;
    const breathe = 1 + 0.008 * Math.sin(t * 2.1);
    const bobY = 3.2 * Math.sin(t * 2.1);

    return [
      { translateX: 320 },
      { translateY: 320 + bobY },
      { scaleX: breathe },
      { scaleY: breathe },
      { translateX: -320 },
      { translateY: -320 },
    ];
  });

  const tailTransform = useDerivedValue(() => {
    const t = clock.value;
    const amp = excitedFlag.value > 0.5 ? 14 : 2.8;
    const freq = excitedFlag.value > 0.5 ? 11 : 2.6;
    const wagRad = (amp * Math.sin(t * freq) * Math.PI) / 180;

    return [
      { translateX: 438 },
      { translateY: 482 },
      { rotate: wagRad },
      { translateX: -438 },
      { translateY: -482 },
    ];
  });

  const blinkScaleY = useDerivedValue(() => {
    const phase = clock.value % 2.9;

    if (phase > 2.74) {
      return 0.14;
    }

    return 1;
  });

  const leftEyeHeight = useDerivedValue(() => 66 * blinkScaleY.value);
  const leftEyeY = useDerivedValue(() => leftEye[1] - 33 * blinkScaleY.value);
  const rightEyeHeight = useDerivedValue(() => 66 * blinkScaleY.value);
  const rightEyeY = useDerivedValue(() => rightEye[1] - 33 * blinkScaleY.value);

  const thinkDot0Y = useDerivedValue(() => {
    const my = (leftEye[1] + rightEye[1]) / 2;

    return my - 15 * Math.max(0, Math.sin(clock.value * 2.4 * Math.PI));
  });

  const thinkDot1Y = useDerivedValue(() => {
    const my = (leftEye[1] + rightEye[1]) / 2;

    return my - 15 * Math.max(0, Math.sin((clock.value * 2.4 - 0.33) * Math.PI));
  });

  const thinkDot2Y = useDerivedValue(() => {
    const my = (leftEye[1] + rightEye[1]) / 2;

    return my - 15 * Math.max(0, Math.sin((clock.value * 2.4 - 0.66) * Math.PI));
  });

  const staticPaths = useMemo(
    () => ({
      happyL: buildArcPath(leftEye[0], leftEye[1], true),
      happyR: buildArcPath(rightEye[0], rightEye[1], true),
      sleepyL: buildArcPath(leftEye[0], leftEye[1], false),
      sleepyR: buildArcPath(rightEye[0], rightEye[1], false),
      heartL: buildHeartPath(leftEye[0], leftEye[1]),
      heartR: buildHeartPath(rightEye[0], rightEye[1]),
      sparkleL: buildSparklePath(leftEye[0], leftEye[1]),
      sparkleR: buildSparklePath(rightEye[0], rightEye[1]),
      winkR: `M${rightEye[0] + 17} ${rightEye[1] - 21} L${rightEye[0] - 17} ${rightEye[1]} L${rightEye[0] + 17} ${rightEye[1] + 21}`,
      sleepingL: `M${leftEye[0] - 23} ${leftEye[1]} L${leftEye[0] + 23} ${leftEye[1]}`,
      sleepingR: `M${rightEye[0] - 23} ${rightEye[1]} L${rightEye[0] + 23} ${rightEye[1]}`,
      squeezedL: `M${leftEye[0] - 18} ${leftEye[1] - 21} L${leftEye[0] + 18} ${leftEye[1]} L${leftEye[0] - 18} ${leftEye[1] + 21}`,
      squeezedR: `M${rightEye[0] + 18} ${rightEye[1] - 21} L${rightEye[0] - 18} ${rightEye[1]} L${rightEye[0] + 18} ${rightEye[1] + 21}`,
      xxL: `M${leftEye[0] - 18} ${leftEye[1] - 20} L${leftEye[0] + 18} ${leftEye[1] + 20} M${leftEye[0] + 18} ${leftEye[1] - 20} L${leftEye[0] - 18} ${leftEye[1] + 20}`,
      xxR: `M${rightEye[0] - 18} ${rightEye[1] - 20} L${rightEye[0] + 18} ${rightEye[1] + 20} M${rightEye[0] + 18} ${rightEye[1] - 20} L${rightEye[0] - 18} ${rightEye[1] + 20}`,
      angryL: `M${leftEye[0] - 22} ${leftEye[1] - 13} L${leftEye[0] + 20} ${leftEye[1] + 7} M${leftEye[0] - 10} ${leftEye[1] + 12} L${leftEye[0] + 18} ${leftEye[1] + 8}`,
      angryR: `M${rightEye[0] + 22} ${rightEye[1] - 13} L${rightEye[0] - 20} ${rightEye[1] + 7} M${rightEye[0] + 10} ${rightEye[1] + 12} L${rightEye[0] - 18} ${rightEye[1] + 8}`,
    }),
    [leftEye, rightEye],
  );

  const wrapperBounceStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleBounce.value }],
  }));

  const midX = (leftEye[0] + rightEye[0]) / 2;

  const canvasNode = (
    <Animated.View style={[styles.canvasWrap, { width: size, height: size }, wrapperBounceStyle]}>
      <Canvas style={{ width: size, height: size }}>
        <Group transform={[{ scale: canvasScale }]}>
          <Group transform={bodyTransform}>
            {tailImage !== null ? (
              <Group transform={tailTransform}>
                {RECOLOR_EFFECT !== null ? (
                  <Rect x={0} y={0} width={640} height={640}>
                    <Shader source={RECOLOR_EFFECT} uniforms={shaderUniforms}>
                      <ImageShader
                        image={tailImage}
                        fit="fill"
                        tx="clamp"
                        ty="clamp"
                        rect={{ x: 0, y: 0, width: 640, height: 640 }}
                      />
                    </Shader>
                  </Rect>
                ) : (
                  <SkiaImage image={tailImage} x={0} y={0} width={640} height={640} fit="fill" />
                )}
              </Group>
            ) : null}

            {bodyImage !== null ? (
              RECOLOR_EFFECT !== null ? (
                <Rect x={0} y={0} width={640} height={640}>
                  <Shader source={RECOLOR_EFFECT} uniforms={shaderUniforms}>
                    <ImageShader
                      image={bodyImage}
                      fit="fill"
                      tx="clamp"
                      ty="clamp"
                      rect={{ x: 0, y: 0, width: 640, height: 640 }}
                    />
                  </Shader>
                </Rect>
              ) : (
                <SkiaImage image={bodyImage} x={0} y={0} width={640} height={640} fit="fill" />
              )
            ) : null}

            {/* Live Expression Eyes */}
            {activeExpression === 'idle' ? (
              <>
                <RoundedRect
                  x={leftEye[0] - 17}
                  y={leftEyeY}
                  width={34}
                  height={leftEyeHeight}
                  r={17}
                  color={EYE_CREAM}
                />
                <RoundedRect
                  x={rightEye[0] - 17}
                  y={rightEyeY}
                  width={34}
                  height={rightEyeHeight}
                  r={17}
                  color={EYE_CREAM}
                />
              </>
            ) : null}

            {activeExpression === 'wink' ? (
              <>
                <RoundedRect
                  x={leftEye[0] - 17}
                  y={leftEyeY}
                  width={34}
                  height={leftEyeHeight}
                  r={17}
                  color={EYE_CREAM}
                />
                <Path
                  path={staticPaths.winkR}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                  strokeJoin="round"
                />
              </>
            ) : null}

            {activeExpression === 'happy' ? (
              <>
                <Path
                  path={staticPaths.happyL}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                  strokeJoin="round"
                />
                <Path
                  path={staticPaths.happyR}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                  strokeJoin="round"
                />
              </>
            ) : null}

            {activeExpression === 'hearts' ? (
              <>
                <Path path={staticPaths.heartL} color={EYE_CREAM} />
                <Path path={staticPaths.heartR} color={EYE_CREAM} />
              </>
            ) : null}

            {activeExpression === 'sparkles' ? (
              <>
                <Path path={staticPaths.sparkleL} color={EYE_CREAM} />
                <Path path={staticPaths.sparkleR} color={EYE_CREAM} />
              </>
            ) : null}

            {activeExpression === 'thinking' ? (
              <>
                <Circle cx={midX - 58} cy={thinkDot0Y} r={16} color={EYE_CREAM} />
                <Circle cx={midX} cy={thinkDot1Y} r={16} color={EYE_CREAM} />
                <Circle cx={midX + 58} cy={thinkDot2Y} r={16} color={EYE_CREAM} />
              </>
            ) : null}

            {activeExpression === 'sleepy' ? (
              <>
                <Path
                  path={staticPaths.sleepyL}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                />
                <Path
                  path={staticPaths.sleepyR}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                />
              </>
            ) : null}

            {activeExpression === 'sleeping' ? (
              <>
                <Path
                  path={staticPaths.sleepingL}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                />
                <Path
                  path={staticPaths.sleepingR}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                />
              </>
            ) : null}

            {activeExpression === 'squeezed' ? (
              <>
                <Path
                  path={staticPaths.squeezedL}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                  strokeJoin="round"
                />
                <Path
                  path={staticPaths.squeezedR}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                  strokeJoin="round"
                />
              </>
            ) : null}

            {activeExpression === 'angry' ? (
              <>
                <Path
                  path={staticPaths.angryL}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={18}
                  strokeCap="round"
                />
                <Path
                  path={staticPaths.angryR}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={18}
                  strokeCap="round"
                />
              </>
            ) : null}

            {activeExpression === 'xx' ? (
              <>
                <Path
                  path={staticPaths.xxL}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                />
                <Path
                  path={staticPaths.xxR}
                  color={EYE_CREAM}
                  style="stroke"
                  strokeWidth={15}
                  strokeCap="round"
                />
              </>
            ) : null}

            {activeExpression === 'dots' ? (
              <>
                <Circle cx={leftEye[0]} cy={leftEye[1]} r={12} color={EYE_CREAM} />
                <Circle cx={rightEye[0]} cy={rightEye[1]} r={12} color={EYE_CREAM} />
              </>
            ) : null}
          </Group>
        </Group>
      </Canvas>
    </Animated.View>
  );

  if (!interactive) {
    return canvasNode;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Interact with agent avatar"
      onPress={handleTap}
    >
      <View>{canvasNode}</View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  canvasWrap: {
    flexShrink: 0,
  },
});
