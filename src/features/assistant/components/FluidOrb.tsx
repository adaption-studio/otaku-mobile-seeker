import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

export type FluidOrbProps = {
  width?: number;
  height?: number;
  borderRadius?: number;
  color?: string;
  /** Reanimated UI-thread voice energy (0..1) — updates at 60/120fps with zero React re-renders. */
  energy?: SharedValue<number>;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
};

const FLUID_ORB_SKSL = `
uniform float2 u_resolution;
uniform float u_time;
uniform half3 u_color;
uniform float u_energy;

float hash(float2 p) {
  return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453123);
}

float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + float2(0.0, 0.0)), hash(i + float2(1.0, 0.0)), u.x),
    mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(float2 p) {
  float v = 0.0;
  float a = 0.6;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p *= 2.0;
    a *= 0.5;
  }
  return v;
}

half4 main(float2 fragCoord) {
  float2 uv = float2(fragCoord.x / u_resolution.x, 1.0 - (fragCoord.y / u_resolution.y));
  float t = u_time;

  float2 drift = float2(
    sin(t) + 0.6 * sin(t * 1.7 + 1.3),
    cos(t * 0.8) + 0.6 * cos(t * 1.3 + 2.1)
  );

  float2 p = float2(uv.x * 1.8, uv.y * 1.0) + drift * 0.7;

  float2 q = float2(fbm(p + drift), fbm(p + float2(3.2, 1.5) - drift));
  float f = fbm(p + 1.2 * q);

  float g = clamp(1.0 - uv.y, 0.0, 1.0);
  float anchor = smoothstep(0.0, 0.3, uv.y);
  float shade = clamp(g + (f - 0.5) * (0.8 + u_energy * 0.28) * anchor, 0.0, 1.0);

  half3 white = half3(0.99, 1.0, 1.0);
  half3 light = mix(white, u_color, half(0.5));
  half3 dark = u_color;

  half3 col = white;
  col = mix(col, light, half(smoothstep(0.28, 0.52, shade)));
  col = mix(col, dark, half(smoothstep(0.58, 0.88, shade)));

  return half4(col, 1.0);
}
`;

const FLUID_EFFECT = Skia.RuntimeEffect.Make(FLUID_ORB_SKSL);

if (FLUID_EFFECT === null) {
  console.error('[FluidOrb] Failed to compile Skia RuntimeEffect shader.');
}

function hexToRgb(hex: string): readonly [number, number, number] {
  let clean = hex.replace('#', '').trim();

  if (clean.length === 3) {
    clean = `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
  }

  const parsed = Number.parseInt(clean, 16);

  if (clean.length !== 6 || Number.isNaN(parsed)) {
    return [0.1, 0.45, 0.95];
  }

  return [
    ((parsed >> 16) & 255) / 255,
    ((parsed >> 8) & 255) / 255,
    (parsed & 255) / 255,
  ];
}

export const FluidOrb = memo(function FluidOrb({
  width = 112,
  height = 68,
  borderRadius = 34,
  color = '#1A73F2',
  energy,
  active = true,
  style,
}: FluidOrbProps) {
  const phase = useSharedValue(0);
  const smoothedEnergy = useSharedValue(0.22);
  const rgb = useMemo(() => hexToRgb(color), [color]);

  // Runs strictly on the Reanimated UI thread at native refresh rate (60/120Hz) with zero JS bridge overhead.
  useFrameCallback((frameInfo) => {
    if (!active) {
      return;
    }

    const rawTarget = energy !== undefined ? energy.value : 0.22;
    const clampedTarget = Math.max(0, Math.min(1, rawTarget));
    smoothedEnergy.value += (clampedTarget - smoothedEnergy.value) * 0.18;

    const dtSec = Math.min(0.05, Math.max(0, (frameInfo.timeSincePreviousFrame ?? 16.6) / 1000));
    const speed = 0.22 + smoothedEnergy.value * 0.36;
    phase.value += dtSec * speed;
  }, active);

  const uniforms = useDerivedValue(
    () => ({
      u_resolution: [width, height],
      u_time: phase.value,
      u_color: [rgb[0], rgb[1], rgb[2]],
      u_energy: smoothedEnergy.value,
    }),
    [width, height, rgb],
  );

  return (
    <View
      style={[
        styles.wrapper,
        {
          width,
          height,
          borderRadius,
          shadowColor: color,
        },
        style,
      ]}
    >
      {FLUID_EFFECT !== null ? (
        <Canvas style={{ width, height }}>
          <Fill>
            <Shader source={FLUID_EFFECT} uniforms={uniforms} />
          </Fill>
        </Canvas>
      ) : (
        <View style={[styles.fallback, { backgroundColor: color }]} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    elevation: 14,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.48,
    shadowRadius: 18,
  },
  fallback: {
    flex: 1,
  },
});
