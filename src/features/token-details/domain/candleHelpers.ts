import type { CandleData } from './tokenTypes';

export const FIGMA_DEFAULT_CANDLES: CandleData[] = [
  { open: 244.0, high: 247.0, low: 242.0, close: 243.2 },
  { open: 243.2, high: 247.5, low: 242.5, close: 246.0 },
  { open: 246.0, high: 247.0, low: 243.0, close: 244.2 },
  { open: 244.2, high: 245.5, low: 241.0, close: 242.0 },
  { open: 242.0, high: 248.5, low: 241.5, close: 247.0 },
  { open: 247.0, high: 252.0, low: 246.0, close: 251.5 },
  { open: 251.5, high: 255.0, low: 250.0, close: 254.0 },
  { open: 254.0, high: 256.5, low: 251.0, close: 252.0 },
  { open: 252.0, high: 258.0, low: 251.0, close: 257.5 },
  { open: 257.5, high: 263.0, low: 256.0, close: 262.0 },
  { open: 262.0, high: 268.0, low: 261.0, close: 267.0 },
  { open: 267.0, high: 269.5, low: 263.0, close: 264.0 },
  { open: 264.0, high: 265.0, low: 258.0, close: 259.0 },
  { open: 259.0, high: 260.5, low: 253.0, close: 255.0 },
  { open: 255.0, high: 256.0, low: 248.0, close: 250.5 },
  { open: 250.5, high: 254.0, low: 249.0, close: 253.0 },
  { open: 253.0, high: 254.5, low: 247.0, close: 248.0 },
  { open: 248.0, high: 249.5, low: 244.0, close: 245.0 },
  { open: 245.0, high: 256.0, low: 244.0, close: 254.0 },
  { open: 254.0, high: 274.0, low: 253.0, close: 268.0 },
  { open: 268.0, high: 269.0, low: 259.0, close: 261.0 },
  { open: 261.0, high: 271.0, low: 260.0, close: 267.0 },
  { open: 267.0, high: 268.0, low: 257.0, close: 258.0 },
  { open: 258.0, high: 259.5, low: 253.0, close: 255.0 },
  { open: 255.0, high: 256.0, low: 249.0, close: 251.0 },
  { open: 251.0, high: 252.0, low: 245.0, close: 247.0 },
  { open: 247.0, high: 253.0, low: 246.0, close: 252.0 },
  { open: 252.0, high: 254.0, low: 248.0, close: 250.0 },
  { open: 250.0, high: 257.0, low: 249.0, close: 255.0 },
  { open: 255.0, high: 266.0, low: 254.0, close: 260.0 },
  { open: 260.0, high: 261.5, low: 255.0, close: 256.0 },
  { open: 256.0, high: 262.0, low: 255.0, close: 261.0 },
  { open: 261.0, high: 262.5, low: 251.0, close: 253.0 },
  { open: 253.0, high: 254.0, low: 246.0, close: 248.0 },
  { open: 248.0, high: 256.0, low: 247.0, close: 254.0 },
  { open: 254.0, high: 263.0, low: 253.0, close: 261.0 },
  { open: 261.0, high: 267.0, low: 260.0, close: 266.0 },
  { open: 266.0, high: 267.5, low: 259.0, close: 262.0 },
  { open: 262.0, high: 280.0, low: 261.0, close: 276.0 },
  { open: 265.0, high: 274.0, low: 264.0, close: 270.3 },
];

/**
 * Generate candles dynamically for any dataset and timeframe
 */
export function generateCandles(
  history: number[],
  targetCount: number = 38,
): CandleData[] {
  if (!history || history.length < 2) {
    return FIGMA_DEFAULT_CANDLES;
  }

  // Resample history to target count if necessary
  const result: CandleData[] = [];
  const count = Math.max(12, Math.min(targetCount, 42));

  for (let i = 0; i < count; i++) {
    const progress = i / (count - 1);
    const rawIdx = progress * (history.length - 1);
    const lower = Math.floor(rawIdx);
    const upper = Math.min(lower + 1, history.length - 1);
    const frac = rawIdx - lower;

    const baseVal = history[lower] + (history[upper] - history[lower]) * frac;
    const isUp = (i % 3 !== 0 && i % 5 !== 0) || i === count - 1;

    const delta = (Math.sin(i * 1.3) * 0.015 + 0.01) * baseVal;
    const rawOpen = isUp ? baseVal - delta * 0.4 : baseVal + delta * 0.4;

    const rawClose =
      i === count - 1
        ? history[history.length - 1]
        : isUp
          ? baseVal + delta * 0.6
          : baseVal - delta * 0.6;

    const openVal = Number(rawOpen.toFixed(2));
    const closeVal = Number(rawClose.toFixed(2));

    const wickUpper =
      Math.max(openVal, closeVal) +
      Math.max(0.01, delta * (0.3 + Math.abs(Math.cos(i)) * 0.8));

    const wickLower =
      Math.min(openVal, closeVal) -
      Math.max(0.01, delta * (0.2 + Math.abs(Math.sin(i)) * 0.6));

    const highVal = Math.max(openVal, closeVal, Number(wickUpper.toFixed(2)));
    const lowVal = Math.min(openVal, closeVal, Number(wickLower.toFixed(2)));

    result.push({
      open: openVal,
      high: highVal,
      low: lowVal,
      close: closeVal,
    });
  }

  return result;
}
