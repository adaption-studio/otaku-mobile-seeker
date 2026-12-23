export type TabSlotResolution<T> =
  | { readonly phase: 'loading'; readonly data: T }
  | { readonly phase: 'ready'; readonly data: T };

/**
 * Pure, synchronous frame-0 resolver for keyed tab data.
 *
 * Guarantees two invariants on every render:
 * 1. Switching to a cached tab renders that tab's data immediately (never previous tab's data).
 * 2. Switching to an uncached tab enters `'loading'` synchronously before `useEffect` fires
 *    (never flashing the previous tab's data and never flashing an empty state before the skeleton).
 */
export function resolveKeyedTabSlot<K extends string, T>(params: {
  readonly activeKey: K;
  readonly stateByKey: Partial<Record<K, T>>;
  readonly getCached?: (key: K) => T | undefined;
  readonly emptyValue: T;
}): TabSlotResolution<T> {
  const inState = params.stateByKey[params.activeKey];

  if (inState !== undefined) {
    return { phase: 'ready', data: inState };
  }

  const cached = params.getCached?.(params.activeKey);

  if (cached !== undefined) {
    return { phase: 'ready', data: cached };
  }

  return { phase: 'loading', data: params.emptyValue };
}

/**
 * Pure, synchronous frame-0 resolver for a single-section dataset (e.g. Perps).
 * Distinguishes `undefined` (not yet loaded → `'loading'`) from an empty array (loaded empty → `'ready'`).
 */
export function resolveSingleSlot<T>(params: {
  readonly stateValue: T | undefined;
  readonly cachedValue?: T | undefined;
  readonly emptyValue: T;
}): TabSlotResolution<T> {
  if (params.stateValue !== undefined) {
    return { phase: 'ready', data: params.stateValue };
  }

  if (params.cachedValue !== undefined) {
    return { phase: 'ready', data: params.cachedValue };
  }

  return { phase: 'loading', data: params.emptyValue };
}
