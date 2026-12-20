export function clampLeverage(value: number, min: number, max: number): number {
  const safeMin = Math.max(1, Math.round(min));
  const safeMax = Math.max(safeMin, Math.round(max));

  return Math.min(safeMax, Math.max(safeMin, Math.round(value)));
}

export function buildLeverageTicks(min: number, max: number): number[] {
  const safeMin = Math.max(1, Math.round(min));
  const safeMax = Math.max(safeMin + 1, Math.round(max));

  if (safeMax === 100 && safeMin === 1) {
    return [1, 25, 50, 75, 100];
  }

  if (safeMax === 50 && safeMin === 1) {
    return [1, 10, 20, 30, 40, 50];
  }

  if (safeMax === 40 && safeMin === 1) {
    return [1, 10, 20, 30, 40];
  }

  if (safeMax === 25 && safeMin === 1) {
    return [1, 5, 10, 15, 20, 25];
  }

  if (safeMax === 20 && safeMin === 1) {
    return [1, 5, 10, 15, 20];
  }

  if (safeMax === 10 && safeMin === 1) {
    return [1, 3, 5, 7, 10];
  }

  const tickCount = Math.min(5, safeMax - safeMin);
  const ticks: number[] = [];

  for (let i = 0; i <= tickCount; i += 1) {
    const raw = safeMin + ((safeMax - safeMin) * i) / tickCount;
    const rounded = i === 0 ? safeMin : i === tickCount ? safeMax : Math.round(raw);

    if (ticks[ticks.length - 1] !== rounded) {
      ticks.push(rounded);
    }
  }

  return ticks;
}

export function findClosestLeverageTick(value: number, ticks: readonly number[]): number {
  let best = ticks[0] ?? value;
  let bestDist = Math.abs(value - best);

  for (const tick of ticks) {
    const dist = Math.abs(value - tick);

    if (dist < bestDist) {
      bestDist = dist;
      best = tick;
    }
  }

  return best;
}
