import { describe, expect, it } from 'bun:test';

import { parseRatesResponseBody } from '../ratesParser';
import {
  convertUsdToCurrency,
  type FiatRatesSnapshot,
  formatCurrencyAmount,
  formatMarketCapCurrency,
} from '../ratesTypes';

describe('ratesService & currency formatters', () => {
  it('parses forex array responses from otaku-new-backend', () => {
    const payload = JSON.stringify([
      { source: 'USD', target: 'EUR', rate: 0.92, time: 1700000000 },
      { source: 'USD', target: 'GBP', rate: 0.79, time: 1700000000 },
      { source: 'USD', target: 'JPY', rate: 152.4, time: 1700000000 },
      { source: 'USD', target: 'NGN', rate: 1620.5, time: 1700000000 },
      { source: 'USD', target: 'INR', rate: 84.1, time: 1700000000 },
      { source: 'USD', target: 'BRL', rate: 5.75, time: 1700000000 },
      { source: 'USD', target: 'VND', rate: 25300, time: 1700000000 },
      { source: 'USD', target: 'PHP', rate: 58.2, time: 1700000000 },
      { source: 'USD', target: 'PKR', rate: 278.4, time: 1700000000 },
    ]);

    const snapshot = parseRatesResponseBody(payload, 12345);

    expect(snapshot.fetchedAt).toBe(12345);
    expect(snapshot.usdMultipliers.EUR).toBe(0.92);
    expect(snapshot.usdMultipliers.NGN).toBe(1620.5);
    expect(snapshot.usdMultipliers.INR).toBe(84.1);
    expect(snapshot.usdMultipliers.PKR).toBe(278.4);
  });

  it('parses wrapped token map responses', () => {
    const payload = JSON.stringify({
      success: true,
      rates: {
        SOL: { usd: 200, eur: 184, gbp: 158 },
        USDC: { usd: 1, eur: 0.92, gbp: 0.79 },
      },
    });

    const snapshot = parseRatesResponseBody(payload, 999);

    expect(snapshot.solPriceUsd).toBe(200);
    expect(snapshot.usdMultipliers.EUR).toBeCloseTo(0.92, 6);
    expect(snapshot.usdMultipliers.GBP).toBeCloseTo(0.79, 6);
  });

  it('rejects malformed payloads', () => {
    expect(() => parseRatesResponseBody('{"invalid":true}')).toThrow();
  });

  it('converts and formats USD, fiat, zero-decimal currencies, and SOL', () => {
    const snapshot: FiatRatesSnapshot = {
      usdMultipliers: {
        USD: 1,
        EUR: 0.9,
        JPY: 150,
        NGN: 1600,
      },
      solPriceUsd: 200,
      fetchedAt: 1000,
    };

    expect(convertUsdToCurrency(100, 'EUR', snapshot)).toBe(90);
    expect(formatCurrencyAmount(100, 'USD', snapshot)).toBe('$100.00');
    expect(formatCurrencyAmount(100, 'EUR', snapshot)).toBe('€90.00');
    expect(formatCurrencyAmount(100, 'JPY', snapshot)).toBe('¥15,000');
    expect(formatCurrencyAmount(100, 'SOL', snapshot)).toBe('◎0.5000');
    expect(formatMarketCapCurrency(1_000_000_000, 'EUR', snapshot)).toBe('€900M');
  });
});
