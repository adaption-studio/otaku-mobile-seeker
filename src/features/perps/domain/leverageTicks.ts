export function clampLeverage(value: number, min: number, max: number): number {
  const safeMin = Math.max(1, Math.round(min));
  const safeMax = Math.max(safeMin, Math.round(max));

  return Math.min(safeMax, Math.max(safeMin, Math.round(value)));
}

export function buildLeverageTicks(min: number, max: number): number[] {
  const safeMin = Math.max(1, Math.round(min));
  const safeMax = Math.max(safeMin + 1, Math.round(max));

  if (safeMax === 50 && safeMin <= 2) {
    return [2, 10, 20, 30, 40, 50];
  }

  if (safeMax === 20 && safeMin === 1) {
    return [1, 5, 10, 15, 20];
  }

  const startTick = safeMax >= 25 && safeMin === 1 ? 2 : safeMin;
  const tickCount = 5;
  const ticks: number[] = [];

  for (let i = 0; i <= tickCount; i += 1) {
    const raw = startTick + ((safeMax - startTick) * i) / tickCount;
    const rounded = i === 0 ? startTick : i === tickCount ? safeMax : Math.round(raw);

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
