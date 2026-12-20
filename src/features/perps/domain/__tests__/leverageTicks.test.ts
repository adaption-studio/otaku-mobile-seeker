import { describe, expect, it } from 'bun:test';

import {
  buildLeverageTicks,
  clampLeverage,
  findClosestLeverageTick,
} from '../leverageTicks';

describe('leverageTicks', () => {
  it('builds 1x-anchored ticks matching live Phoenix market maxLeverages', () => {
    expect(buildLeverageTicks(1, 100)).toEqual([1, 25, 50, 75, 100]);
    expect(buildLeverageTicks(1, 40)).toEqual([1, 10, 20, 30, 40]);
    expect(buildLeverageTicks(1, 25)).toEqual([1, 5, 10, 15, 20, 25]);
    expect(buildLeverageTicks(1, 20)).toEqual([1, 5, 10, 15, 20]);
    expect(buildLeverageTicks(1, 10)).toEqual([1, 3, 5, 7, 10]);
    expect(buildLeverageTicks(1, 3)).toEqual([1, 2, 3]);
  });

  it('clamps leverage within [min, max] and resolves nearest tick label', () => {
    expect(clampLeverage(0, 1, 40)).toBe(1);
    expect(clampLeverage(64, 1, 40)).toBe(40);
    expect(clampLeverage(27.6, 1, 40)).toBe(28);

    const ticks = buildLeverageTicks(1, 40);

    expect(findClosestLeverageTick(28, ticks)).toBe(30);
    expect(findClosestLeverageTick(14, ticks)).toBe(10);
  });
});
