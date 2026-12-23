import { describe, expect, it } from 'bun:test';

import { resolveKeyedTabSlot, resolveSingleSlot } from '../tabSlotState';

describe('tabSlotState (instant tab switch & zero empty-flash invariants)', () => {
  it('synchronously enters loading on frame 0 when switching from a populated tab to an uncached tab', () => {
    const stateByKey: Partial<Record<'trending' | 'top_gainers', readonly string[]>> = {
      trending: ['SOL', 'JUP', 'BONK'],
    };

    const slot = resolveKeyedTabSlot({
      activeKey: 'top_gainers',
      stateByKey,
      getCached: () => undefined,
      emptyValue: [],
    });

    expect(slot.phase).toBe('loading');
    expect(slot.data).toEqual([]);
  });

  it('synchronously returns cached data on frame 0 without waiting for useEffect', () => {
    type PredictKey = 'Politics' | 'Weather' | 'Mentions';

    const cache = new Map<PredictKey, readonly string[]>([
      ['Weather', ['Highest temperature in Singapore on December 24?']],
      ['Mentions', ['What will Trump say during his NORAD Santa calls?']],
    ]);

    const stateByKey: Partial<Record<PredictKey, readonly string[]>> = {
      Politics: ['Presidential Election Winner 2028'],
    };

    const empty: readonly string[] = [];

    const weatherSlot = resolveKeyedTabSlot<PredictKey, readonly string[]>({
      activeKey: 'Weather',
      stateByKey,
      getCached: (key) => cache.get(key),
      emptyValue: empty,
    });

    expect(weatherSlot.phase).toBe('ready');
    expect(weatherSlot.data).toEqual(['Highest temperature in Singapore on December 24?']);

    const mentionsSlot = resolveKeyedTabSlot<PredictKey, readonly string[]>({
      activeKey: 'Mentions',
      stateByKey,
      getCached: (key) => cache.get(key),
      emptyValue: empty,
    });

    expect(mentionsSlot.phase).toBe('ready');
    expect(mentionsSlot.data).toEqual(['What will Trump say during his NORAD Santa calls?']);
  });

  it('distinguishes loaded empty tab ([]) from uncached loading tab (undefined)', () => {
    const loadedEmptySlot = resolveKeyedTabSlot({
      activeKey: 'Tools',
      stateByKey: { Tools: [] },
      getCached: () => undefined,
      emptyValue: [],
    });

    expect(loadedEmptySlot.phase).toBe('ready');
    expect(loadedEmptySlot.data).toEqual([]);
  });

  it('resolves single-slot sections (Perps) to loading until hydrated or cached', () => {
    const uncached = resolveSingleSlot<readonly string[]>({
      stateValue: undefined,
      cachedValue: undefined,
      emptyValue: [],
    });

    expect(uncached.phase).toBe('loading');
    expect(uncached.data).toEqual([]);

    const fromCache = resolveSingleSlot<readonly string[]>({
      stateValue: undefined,
      cachedValue: ['SOL-PERP', 'BTC-PERP'],
      emptyValue: [],
    });

    expect(fromCache.phase).toBe('ready');
    expect(fromCache.data).toEqual(['SOL-PERP', 'BTC-PERP']);

    const loadedEmpty = resolveSingleSlot<readonly string[]>({
      stateValue: [],
      cachedValue: undefined,
      emptyValue: [],
    });

    expect(loadedEmpty.phase).toBe('ready');
    expect(loadedEmpty.data).toEqual([]);
  });
});
