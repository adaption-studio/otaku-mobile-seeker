import { z } from 'zod';

import { Endpoints, request } from '@/services/api';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

import { parseRatesResponseBody } from './ratesParser';
import {
  type CurrencyCode,
  type FiatRatesSnapshot,
  isCurrencyCode,
} from './ratesTypes';

const FRESH_TTL_MS = 15 * 60_000;

const STALE_TTL_MS = 3 * 60 * 60_000;

const CachedSnapshotSchema = z.object({
  usdMultipliers: z.record(z.string(), z.number().finite().positive()),
  solPriceUsd: z.number().finite().positive().nullable(),
  fetchedAt: z.number().finite().nonnegative(),
});

let inMemoryCache: FiatRatesSnapshot | null = null;

let inflightRequest: Promise<FiatRatesSnapshot> | null = null;

function buildEmptySnapshot(fetchedAt: number): FiatRatesSnapshot {
  return {
    usdMultipliers: { USD: 1 },
    solPriceUsd: null,
    fetchedAt,
  };
}

function loadCachedSnapshot(): FiatRatesSnapshot | null {
  if (inMemoryCache !== null) {
    return inMemoryCache;
  }

  const raw = nonSecretStorage.getString(StorageKeys.ratesCache);

  if (!raw) {
    return null;
  }

  try {
    const parsed = CachedSnapshotSchema.safeParse(JSON.parse(raw));

    if (!parsed.success) {
      return null;
    }

    const multipliers: Partial<Record<CurrencyCode, number>> = { USD: 1 };

    for (const [key, val] of Object.entries(parsed.data.usdMultipliers)) {
      if (isCurrencyCode(key) && key !== 'SOL') {
        multipliers[key] = val;
      }
    }

    const snapshot: FiatRatesSnapshot = {
      usdMultipliers: multipliers,
      solPriceUsd: parsed.data.solPriceUsd,
      fetchedAt: parsed.data.fetchedAt,
    };

    inMemoryCache = snapshot;

    return snapshot;
  } catch (err: unknown) {
    console.warn('[RatesService] Failed to parse cached rates:', err);

    return null;
  }
}

function saveCachedSnapshot(snapshot: FiatRatesSnapshot): void {
  inMemoryCache = snapshot;

  try {
    nonSecretStorage.setString(StorageKeys.ratesCache, JSON.stringify(snapshot));
  } catch (err: unknown) {
    console.warn('[RatesService] Failed to persist rates cache:', err);
  }
}

export const ratesService = {
  getCachedRates(): FiatRatesSnapshot | null {
    const cached = loadCachedSnapshot();

    if (!cached) {
      return null;
    }

    if (Date.now() - cached.fetchedAt > STALE_TTL_MS) {
      return null;
    }

    return cached;
  },

  isFresh(snapshot: FiatRatesSnapshot | null): boolean {
    if (!snapshot) {
      return false;
    }

    return Date.now() - snapshot.fetchedAt < FRESH_TTL_MS;
  },

  async fetchLatestRates(force = false): Promise<FiatRatesSnapshot> {
    const cached = loadCachedSnapshot();

    if (!force && this.isFresh(cached) && cached !== null) {
      return cached;
    }

    if (inflightRequest !== null) {
      return inflightRequest;
    }

    const runFetch = async (): Promise<FiatRatesSnapshot> => {
      try {
        const snapshot = await request<FiatRatesSnapshot>({
          method: 'GET',
          path: Endpoints.rates.latest,
          parse: (body) => parseRatesResponseBody(body),
        });

        saveCachedSnapshot(snapshot);

        return snapshot;
      } catch (err: unknown) {
        if (cached && Date.now() - cached.fetchedAt <= STALE_TTL_MS) {
          return cached;
        }

        throw err;
      } finally {
        inflightRequest = null;
      }
    };

    inflightRequest = runFetch();

    return inflightRequest;
  },

  buildEmptySnapshot,
};
