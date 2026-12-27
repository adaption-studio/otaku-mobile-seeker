import { Canvas, Fill, Shader, Skia } from "@shopify/react-native-skia";
import { memo, useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import {
  Easing,
  runOnJS,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export type RainbowRippleOverlayProps = {
  /** Increment or flip to true whenever the assistant overlay is triggered. */
  triggerKey: number;
  /** Duration of the full-screen rainbow wave sweep in milliseconds. */
  durationMs?: number;
};

const RAINBOW_RIPPLE_SKSL = `
uniform float2 u_resolution;
uniform float u_progress;

half4 main(float2 fragCoord) {
  float2 safeRes = max(u_resolution, float2(1.0));
  float2 uv = fragCoord / safeRes;
  float aspect = safeRes.y / safeRes.x;

  // Radiate smoothly upward from bottom-center across the entire screen
  float2 origin = float2(0.5, 1.04);
  float2 delta = float2(uv.x - origin.x, (uv.y - origin.y) * aspect);
  float maxDist = length(float2(0.55, 1.08 * aspect));
  float dist = length(delta) / max(maxDist, 0.001);

  // Wavefront travels from -0.22 to 1.38 in normalized diagonal space
  float waveCenter = mix(-0.22, 1.38, u_progress);
  float bandWidth = 0.36;
  float signedOffset = (dist - waveCenter) / bandWidth;

  // Soft Gaussian envelope for dreamy, zero-hard-edge atmospheric wash
  float gaussian = exp(-signedOffset * signedOffset * 2.15);

  // Smooth master fade-in and fade-out
  float fadeIn = smoothstep(0.0, 0.16, u_progress);
  float fadeOut = 1.0 - smoothstep(0.62, 1.0, u_progress);
  float alpha = gaussian * fadeIn * fadeOut * 0.56;

  // Iridescent spectrum along the wave depth:
  // leading mint/lime -> aqua/cyan -> sky blue -> lavender -> soft coral blush
  float t = clamp(signedOffset * 0.5 + 0.5, 0.0, 1.0);
  half3 cCoral    = half3(1.00, 0.45, 0.58);
  half3 cLavender = half3(0.72, 0.56, 1.00);
  half3 cSky      = half3(0.39, 0.67, 1.00);
  half3 cCyan     = half3(0.37, 0.92, 0.98);
  half3 cMint     = half3(0.53, 1.00, 0.72);

  half3 col = mix(cCoral, cLavender, smoothstep(0.0, 0.28, t));
  col = mix(col, cSky, smoothstep(0.24, 0.54, t));
  col = mix(col, cCyan, smoothstep(0.50, 0.78, t));
  col = mix(col, cMint, smoothstep(0.74, 1.0, t));

  return half4(col * alpha, alpha);
}
`;

export const RainbowRippleOverlay = memo(function RainbowRippleOverlay({
  triggerKey,
  durationMs = 1150,
}: RainbowRippleOverlayProps) {
  const { width, height } = useWindowDimensions();
  const [isPlaying, setIsPlaying] = useState(false);
  const progress = useSharedValue(0);

  const effect = useMemo(() => Skia.RuntimeEffect.Make(RAINBOW_RIPPLE_SKSL), []);

  useEffect(() => {
    if (triggerKey <= 0 || !effect) {
      return;
    }

    setIsPlaying(true);
    progress.value = 0;
    progress.value = withTiming(
      1,
      {
        duration: durationMs,
        easing: Easing.out(Easing.cubic),
      },
      (finished) => {
        if (finished) {
          runOnJS(setIsPlaying)(false);
        }
      },
    );
  }, [durationMs, effect, progress, triggerKey]);

  const uniforms = useDerivedValue(() => ({
    u_resolution: [width, height],
    u_progress: progress.value,
  }));

  if (!isPlaying || !effect || width <= 0 || height <= 0) {
    return null;
  }

  return (
    <Canvas pointerEvents="none" style={styles.canvas}>
      <Fill>
        <Shader source={effect} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
});

const styles = StyleSheet.create({
  canvas: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 4,
  },
});
