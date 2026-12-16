import { describe, expect, it } from 'bun:test';

import {
  buildLeverageTicks,
  clampLeverage,
  findClosestLeverageTick,
} from '../leverageTicks';

describe('leverageTicks', () => {
  it('builds 2x..50x ticks matching the slider design', () => {
    expect(buildLeverageTicks(1, 50)).toEqual([2, 10, 20, 30, 40, 50]);
    expect(buildLeverageTicks(1, 20)).toEqual([1, 5, 10, 15, 20]);
  });

  it('clamps leverage within [min, max] and resolves nearest tick label', () => {
    expect(clampLeverage(0, 1, 50)).toBe(1);
    expect(clampLeverage(64, 1, 50)).toBe(50);
    expect(clampLeverage(27.6, 1, 50)).toBe(28);

    const ticks = buildLeverageTicks(1, 50);

    expect(findClosestLeverageTick(28, ticks)).toBe(30);
    expect(findClosestLeverageTick(14, ticks)).toBe(10);
  });
});
