import { z } from 'zod';

import {
  CURRENCY_CODES,
  type CurrencyCode,
  type FiatRatesSnapshot,
  isCurrencyCode,
} from './ratesTypes';

const ForexPairSchema = z.object({
  source: z.string().min(1),
  target: z.string().min(1),
  rate: z.number().finite().positive(),
  time: z.union([z.number(), z.string()]).optional(),
});

const ForexArraySchema = z.array(ForexPairSchema).min(1);

const TokenFiatRateSchema = z
  .object({
    usd: z.number().finite().positive(),
  })
  .catchall(z.number().finite().positive());

const WrappedRatesSchema = z.object({
  success: z.literal(true),
  rates: z.record(z.string(), TokenFiatRateSchema),
});

function setMultiplier(
  multipliers: Partial<Record<CurrencyCode, number>>,
  code: CurrencyCode,
  rate: number,
): void {
  if (Number.isFinite(rate) && rate > 0) {
    multipliers[code] = rate;
  }
}

export function parseRatesResponseBody(rawBody: string, now = Date.now()): FiatRatesSnapshot {
  const json: unknown = JSON.parse(rawBody);
  const forexParsed = ForexArraySchema.safeParse(json);

  if (forexParsed.success) {
    const multipliers: Partial<Record<CurrencyCode, number>> = { USD: 1 };

    for (const pair of forexParsed.data) {
      if (pair.source.toUpperCase() !== 'USD') {
        continue;
      }

      const targetUpper = pair.target.toUpperCase();

      if (isCurrencyCode(targetUpper) && targetUpper !== 'SOL') {
        setMultiplier(multipliers, targetUpper, pair.rate);
      }
    }

    return {
      usdMultipliers: multipliers,
      solPriceUsd: null,
      fetchedAt: now,
    };
  }

  const wrappedParsed = WrappedRatesSchema.safeParse(json);

  if (wrappedParsed.success) {
    const tokens = new Map(Object.entries(wrappedParsed.data.rates));
    const solRate = tokens.get('SOL');
    const reference = tokens.get('USDC') ?? solRate ?? tokens.values().next().value;
    const multipliers: Partial<Record<CurrencyCode, number>> = { USD: 1 };

    if (reference && reference.usd > 0) {
      const refEntries = new Map(Object.entries(reference));

      for (const code of CURRENCY_CODES) {
        if (code === 'USD' || code === 'SOL') {
          continue;
        }

        const targetVal = refEntries.get(code.toLowerCase());

        if (targetVal !== undefined && Number.isFinite(targetVal) && targetVal > 0) {
          setMultiplier(multipliers, code, targetVal / reference.usd);
        }
      }
    }

    return {
      usdMultipliers: multipliers,
      solPriceUsd: solRate?.usd ?? null,
      fetchedAt: now,
    };
  }

  throw new Error('Invalid exchange rates payload from server.');
}
