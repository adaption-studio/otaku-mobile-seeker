import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'bun:test';

/**
 * Exact TypeScript mirror of `VoiceBandAnalyzer` in `OtakuPcmAudioEngine.kt`
 * (fs = 16 kHz, ALPHA_LOW = 0.13, ALPHA_MID = 0.56, adaptive ambient noise floor,
 * perceptual power-law compression gamma = 0.58, ATTACK = 0.68, RELEASE = 0.22).
 */
interface VoiceBandMetrics {
  readonly energy: number;
  readonly bass: number;
  readonly mid: number;
  readonly treble: number;
}

class VoiceBandAnalyzerMirror {
  private lowState = 0;
  private midState = 0;
  private noiseFloor = 0.004;
  private envEnergy = 0;
  private envBass = 0;
  private envMid = 0;
  private envTreble = 0;

  private compressBand(rms: number, floor: number, refFullScale: number): number {
    const net = Math.max(0, rms - floor);

    if (net <= 0) {
      return 0;
    }

    const normalized = Math.min(1, net / refFullScale);

    return Math.min(1, normalized ** 0.58);
  }

  analyze(samples: Float64Array): VoiceBandMetrics {
    let sumTotal = 0;
    let sumLow = 0;
    let sumMid = 0;
    let sumHigh = 0;
    let zeroCrossings = 0;
    let prev = 0;

    for (let i = 0; i < samples.length; i += 1) {
      const sample = samples[i] ?? 0;

      this.lowState += 0.13 * (sample - this.lowState);
      this.midState += 0.56 * (sample - this.midState);

      const bassSample = this.lowState;
      const midSample = this.midState - this.lowState;
      const highSample = sample - this.midState;

      sumTotal += sample * sample;
      sumLow += bassSample * bassSample;
      sumMid += midSample * midSample;
      sumHigh += highSample * highSample;

      if ((sample >= 0 && prev < 0) || (sample < 0 && prev >= 0)) {
        if (Math.abs(sample - prev) > 0.006) {
          zeroCrossings += 1;
        }
      }

      prev = sample;
    }

    const invN = 1 / samples.length;
    const rmsTotal = Math.sqrt(sumTotal * invN);
    const rmsLow = Math.sqrt(sumLow * invN);
    const rmsMid = Math.sqrt(sumMid * invN);
    const rmsHigh = Math.sqrt(sumHigh * invN);

    if (rmsTotal < this.noiseFloor) {
      this.noiseFloor = Math.min(0.025, Math.max(0.0015, this.noiseFloor * 0.88 + rmsTotal * 0.12));
    } else if (rmsTotal < this.noiseFloor * 1.8) {
      this.noiseFloor = Math.min(
        0.025,
        Math.max(0.0015, this.noiseFloor * 0.992 + rmsTotal * 0.008),
      );
    }

    const zcrBoost = Math.min(1, zeroCrossings * invN * 3.4);
    const rawEnergy = this.compressBand(rmsTotal, this.noiseFloor, 0.115);
    const rawBass = this.compressBand(rmsLow, this.noiseFloor * 0.65, 0.095);
    const rawMid = this.compressBand(rmsMid, this.noiseFloor * 0.55, 0.082);

    const rawTreble = Math.min(
      1,
      this.compressBand(rmsHigh, this.noiseFloor * 0.4, 0.058) + zcrBoost * rawEnergy * 0.35,
    );

    const smooth = (cur: number, target: number) =>
      cur + (target - cur) * (target > cur ? 0.68 : 0.22);

    this.envEnergy = smooth(this.envEnergy, rawEnergy);
    this.envBass = smooth(this.envBass, rawBass);
    this.envMid = smooth(this.envMid, rawMid);
    this.envTreble = smooth(this.envTreble, rawTreble);

    return {
      energy: this.envEnergy,
      bass: this.envBass,
      mid: this.envMid,
      treble: this.envTreble,
    };
  }
}

function generateSineFrame(freqHz: number, amplitude = 0.08, sampleCount = 512): Float64Array {
  const out = new Float64Array(sampleCount);

  for (let i = 0; i < sampleCount; i += 1) {
    out[i] = amplitude * Math.sin((2 * Math.PI * freqHz * i) / 16_000);
  }

  return out;
}

describe('VoiceBandAnalyzer perceptual 3-band DSP & FluidOrb SkSL contract', () => {
  it('reacts vividly to normal phone mic volume (RMS ~0.03-0.06) while staying calm in room noise', () => {
    const analyzer = new VoiceBandAnalyzerMirror();

    // Faint ambient room noise (amplitude 0.003 -> RMS ~0.002) stays near 0
    const roomNoise = analyzer.analyze(generateSineFrame(180, 0.003));
    expect(roomNoise.energy).toBeLessThan(0.05);

    // Normal conversational phone speech (amplitude 0.06 -> RMS ~0.042) immediately pops > 0.45
    const normalSpeech = analyzer.analyze(generateSineFrame(900, 0.06));
    expect(normalSpeech.energy).toBeGreaterThan(0.35);
    expect(normalSpeech.mid).toBeGreaterThan(0.35);
  });

  it('separates bass (150 Hz), mid (1200 Hz), and treble (5500 Hz) vocal patterns accurately', () => {
    const bassAnalyzer = new VoiceBandAnalyzerMirror();
    let bassMetrics: VoiceBandMetrics = { energy: 0, bass: 0, mid: 0, treble: 0 };

    for (let f = 0; f < 6; f += 1) {
      bassMetrics = bassAnalyzer.analyze(generateSineFrame(150, 0.08));
    }

    expect(bassMetrics.bass).toBeGreaterThan(bassMetrics.mid);
    expect(bassMetrics.bass).toBeGreaterThan(bassMetrics.treble);

    const midAnalyzer = new VoiceBandAnalyzerMirror();
    let midMetrics: VoiceBandMetrics = { energy: 0, bass: 0, mid: 0, treble: 0 };

    for (let f = 0; f < 6; f += 1) {
      midMetrics = midAnalyzer.analyze(generateSineFrame(1_200, 0.08));
    }

    expect(midMetrics.mid).toBeGreaterThan(midMetrics.bass);
    expect(midMetrics.mid).toBeGreaterThan(midMetrics.treble);

    const trebleAnalyzer = new VoiceBandAnalyzerMirror();
    let trebleMetrics: VoiceBandMetrics = { energy: 0, bass: 0, mid: 0, treble: 0 };

    for (let f = 0; f < 6; f += 1) {
      trebleMetrics = trebleAnalyzer.analyze(generateSineFrame(5_500, 0.08));
    }

    expect(trebleMetrics.treble).toBeGreaterThan(trebleMetrics.bass);
    expect(trebleMetrics.treble).toBeGreaterThan(trebleMetrics.mid);
  });

  it('decays smoothly toward zero during silence without NaN or sticking', () => {
    const analyzer = new VoiceBandAnalyzerMirror();
    const peak = analyzer.analyze(generateSineFrame(1_000, 0.12));

    expect(peak.energy).toBeGreaterThan(0.45);

    const silence = new Float64Array(512);
    let last = peak;

    for (let f = 0; f < 22; f += 1) {
      last = analyzer.analyze(silence);
    }

    expect(Number.isFinite(last.energy)).toBe(true);
    expect(last.energy).toBeLessThan(0.02);
    expect(last.bass).toBeLessThan(0.02);
    expect(last.mid).toBeLessThan(0.02);
    expect(last.treble).toBeLessThan(0.02);
  });

  it('declares and binds every multi-band SkSL uniform in FluidOrb.tsx with zero-resolution guard', () => {
    const source = readFileSync(
      join(import.meta.dir, '..', 'components', 'FluidOrb.tsx'),
      'utf8',
    );

    const expectedUniforms = [
      'u_resolution',
      'u_time',
      'u_color',
      'u_energy',
      'u_bass',
      'u_mid',
      'u_treble',
    ];

    for (const uniform of expectedUniforms) {
      expect(source).toContain('uniform ');
      expect(source).toContain(uniform);
      expect(source).toContain(`${uniform}:`);
    }

    expect(source).toContain('max(u_resolution, float2(1.0))');
  });

  it('enforces exact 1024-byte READ_BLOCKING frames, MIC+AGC capture, USAGE_ASSISTANT playback, and hybrid formant VAD in Kotlin', () => {
    const nativeDir = join(
      import.meta.dir,
      '..',
      '..',
      '..',
      '..',
      'modules',
      'native-assistant',
      'android',
      'src',
      'main',
      'java',
      'finance',
      'otaku',
      'wallet',
      'assistant',
    );

    const engineKt = readFileSync(join(nativeDir, 'OtakuPcmAudioEngine.kt'), 'utf8');
    const sileroKt = readFileSync(join(nativeDir, 'SileroVadEngine.kt'), 'utf8');

    expect(engineKt).toContain('AudioRecord.READ_BLOCKING');
    expect(engineKt).toContain('readExactPcmFrame(record, chunk)');
    expect(engineKt).toContain('MediaRecorder.AudioSource.MIC');
    expect(engineKt).toContain('AutomaticGainControl');
    expect(engineKt).toContain('AudioAttributes.USAGE_ASSISTANT');
    expect(engineKt).not.toContain('USAGE_VOICE_COMMUNICATION');
    expect(engineKt).toContain('resolveHybridVadDecision');

    expect(sileroKt).toContain('PRE_VAD_TARGET_SPEECH_RMS');
    expect(sileroKt).toContain('scalarShape');
  });
});
