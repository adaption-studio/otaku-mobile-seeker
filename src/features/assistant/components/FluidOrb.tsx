import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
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
  /** Reanimated UI-thread overall voice energy (0..1) at 60/120fps with zero React re-renders. */
  energy?: SharedValue<number>;
  /** Low-band vocal fundamental & vowel swell (85-380 Hz, 0..1). */
  bass?: SharedValue<number>;
  /** Mid-band vocal formants & syllable waves (380-3200 Hz, 0..1). */
  mid?: SharedValue<number>;
  /** High-band consonants & sibilant shimmer (3200-7500 Hz, 0..1). */
  treble?: SharedValue<number>;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
};

const FLUID_ORB_SKSL = `
uniform float2 u_resolution;
uniform float u_time;
uniform half3 u_color;
uniform float u_energy;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;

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
  float a = 0.58;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p *= 2.05;
    a *= 0.5;
  }
  return v;
}

half4 main(float2 fragCoord) {
  float2 safeRes = max(u_resolution, float2(1.0));
  float2 uv = float2(fragCoord.x / safeRes.x, 1.0 - (fragCoord.y / safeRes.y));
  float t = u_time;

  // Center-weighted capsule envelope so wave crests peak organically near the middle
  float env = sin(clamp(uv.x, 0.0, 1.0) * 3.14159265);

  // Mid-band traveling harmonic speech waves (react immediately to vocal syllables & formants)
  float waveA = sin(uv.x * 6.2 - t * 2.6) * (0.035 + u_mid * 0.28);
  float waveB = sin(uv.x * 11.4 + t * 3.4) * (0.018 + u_mid * 0.14 + u_treble * 0.12);
  float waveLift = (waveA + waveB) * env;

  // Bass-driven slow vertical buoyancy & core swell
  float2 drift = float2(
    sin(t * 0.9) + 0.55 * sin(t * 1.65 + 1.3),
    cos(t * 0.78) + 0.55 * cos(t * 1.3 + 2.1)
  );

  float2 p = float2(uv.x * 2.0, (uv.y - waveLift - u_bass * 0.12) * 1.15)
    + drift * (0.55 + u_mid * 0.45);

  // Treble adds crisp high-frequency surface curl on consonants ("s", "t", "k", "sh")
  float curlScale = 1.05 + u_treble * 1.35 + u_bass * 0.45;
  float2 q = float2(fbm(p + drift), fbm(p + float2(3.2, 1.5) - drift));
  float f = fbm(p + curlScale * q);

  float horizon = clamp(1.0 - uv.y + waveLift * 0.85 + u_bass * 0.14, 0.0, 1.0);
  float anchor = smoothstep(0.0, 0.26, uv.y);
  float shade = clamp(
    horizon + (f - 0.5) * (0.76 + u_energy * 0.44 + u_treble * 0.28) * anchor,
    0.0,
    1.0
  );

  half3 white = half3(0.99, 0.99, 1.0);
  half3 ember = mix(white, u_color, half(0.46));
  half3 core = u_color;
  half3 obsidian = half3(0.08, 0.04, 0.06);

  half3 col = white;
  col = mix(col, ember, half(smoothstep(0.24, 0.48, shade)));
  col = mix(col, core, half(smoothstep(0.50, 0.78, shade)));
  col = mix(col, obsidian, half(smoothstep(0.80, 1.0, shade) * (0.65 - u_bass * 0.25)));

  // Luminous consonant shimmer ridge driven by treble sibilants
  float crestDist = abs((uv.y - 0.54) - waveLift * 0.75);
  float shimmer = exp(-crestDist * 14.0) * env * (0.14 + u_treble * 0.65 + u_mid * 0.22);
  col = mix(col, white, half(clamp(shimmer, 0.0, 0.78)));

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
    return [1.0, 0.26, 0.27];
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
  color = '#FF4245',
  energy,
  bass,
  mid,
  treble,
  active = true,
  style,
}: FluidOrbProps) {
  const phase = useSharedValue(0);
  const smoothedEnergy = useSharedValue(0.16);
  const smoothedBass = useSharedValue(0.08);
  const smoothedMid = useSharedValue(0.08);
  const smoothedTreble = useSharedValue(0.05);
  const rgb = useMemo(() => hexToRgb(color), [color]);

  // Runs strictly on the Reanimated UI thread at native 60/120Hz with asymmetric
  // syllable attack (0.42) and smooth breath release (0.12).
  useFrameCallback((frameInfo) => {
    if (!active) {
      return;
    }

    const rawEnergy = Math.max(0.05, Math.min(1, energy !== undefined ? energy.value : 0.16));
    const rawBass = Math.max(0.02, Math.min(1, bass !== undefined ? bass.value : rawEnergy * 0.85));
    const rawMid = Math.max(0.02, Math.min(1, mid !== undefined ? mid.value : rawEnergy * 0.9));

    const rawTreble = Math.max(
      0.02,
      Math.min(1, treble !== undefined ? treble.value : rawEnergy * 0.6),
    );

    const kEnergy = rawEnergy > smoothedEnergy.value ? 0.62 : 0.18;
    const kBass = rawBass > smoothedBass.value ? 0.62 : 0.18;
    const kMid = rawMid > smoothedMid.value ? 0.66 : 0.2;
    const kTreble = rawTreble > smoothedTreble.value ? 0.72 : 0.22;

    smoothedEnergy.value += (rawEnergy - smoothedEnergy.value) * kEnergy;
    smoothedBass.value += (rawBass - smoothedBass.value) * kBass;
    smoothedMid.value += (rawMid - smoothedMid.value) * kMid;
    smoothedTreble.value += (rawTreble - smoothedTreble.value) * kTreble;

    const dtSec = Math.min(0.05, Math.max(0, (frameInfo.timeSincePreviousFrame ?? 16.6) / 1000));
    const speed = 0.28 + smoothedMid.value * 1.25 + smoothedEnergy.value * 0.58;
    phase.value += dtSec * speed;
  }, active);

  const uniforms = useDerivedValue(
    () => ({
      u_resolution: [width, height],
      u_time: phase.value,
      u_color: [rgb[0], rgb[1], rgb[2]],
      u_energy: smoothedEnergy.value,
      u_bass: smoothedBass.value,
      u_mid: smoothedMid.value,
      u_treble: smoothedTreble.value,
    }),
    [width, height, rgb],
  );

  const breathingScaleStyle = useAnimatedStyle(() => {
    const scale = 1 + Math.min(0.078, smoothedBass.value * 0.052 + smoothedEnergy.value * 0.026);

    return {
      transform: [{ scale }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          width,
          height,
          borderRadius,
          shadowColor: color,
        },
        breathingScaleStyle,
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
    </Animated.View>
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
