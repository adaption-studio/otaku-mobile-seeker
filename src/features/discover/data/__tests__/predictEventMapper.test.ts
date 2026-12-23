import { describe, expect, it } from 'bun:test';

import {
  formatCompactUsd,
  mapJupiterEventToPredict,
  normalizePredictCategory,
  parsePredictionMarketsEnvelope,
  priceToPercent,
} from '../predictEventMapper';

describe('predictEventMapper', () => {
  it('converts micro-USD and decimal probabilities accurately', () => {
    expect(priceToPercent(650_000)).toBe(65);
    expect(priceToPercent('420000')).toBe(42);
    expect(priceToPercent('0.72')).toBe(72);
    expect(priceToPercent(undefined, 50)).toBe(50);
  });

  it('normalizes all Jupiter prediction categories including Tech, Finance, Weather, and Mentions', () => {
    expect(normalizePredictCategory('politics')).toBe('Politics');
    expect(normalizePredictCategory('CRYPTO')).toBe('Crypto');
    expect(normalizePredictCategory('sports')).toBe('Sports');
    expect(normalizePredictCategory('esports')).toBe('Esports');
    expect(normalizePredictCategory('culture')).toBe('Culture');
    expect(normalizePredictCategory('economics')).toBe('Economics');
    expect(normalizePredictCategory('tech')).toBe('Tech');
    expect(normalizePredictCategory('finance')).toBe('Finance');
    expect(normalizePredictCategory('weather')).toBe('Weather');
    expect(normalizePredictCategory('mentions')).toBe('Mentions');
  });

  it('formats compact USD volumes accurately', () => {
    expect(formatCompactUsd(22_810_000).formatted).toBe('$22.81M');
    expect(formatCompactUsd(12_500).formatted).toBe('$12.5K');
    expect(formatCompactUsd(0).formatted).toBe('$0.0M');
  });

  it('maps a multi-market Jupiter politics event sorted by highest probability', () => {
    const mapped = mapJupiterEventToPredict({
      eventId: 'evt-fed-dec',
      category: 'economics',
      isLive: false,
      volumeUsd: '22810000',
      metadata: {
        title: 'Fed Decision in December?',
        imageUrl: 'https://cdn.example.com/fed.png',
        series: 'Monthly',
      },
      markets: [
        {
          marketId: 'mkt-no-change',
          metadata: { subtitle: 'No change' },
          pricing: { buyYesPriceUsd: 30_000, buyNoPriceUsd: 970_000 },
        },
        {
          marketId: 'mkt-25bps',
          metadata: { subtitle: '25 bps increase' },
          pricing: { buyYesPriceUsd: 890_000, buyNoPriceUsd: 110_000 },
        },
        {
          marketId: 'mkt-50bps',
          metadata: { subtitle: '50+ bps increase' },
          pricing: { buyYesPriceUsd: 80_000, buyNoPriceUsd: 920_000 },
        },
      ],
    });

    expect(mapped.id).toBe('evt-fed-dec');
    expect(mapped.category).toBe('Economics');
    expect(mapped.volumeUsd).toBe('$22.81M');
    expect(mapped.cadenceLabel).toBe('Monthly');
    expect(mapped.outcomesCount).toBe(3);
    expect(mapped.outcomes[0]?.name).toBe('25 bps increase');
    expect(mapped.outcomes[0]?.probabilityPercent).toBe(89);
    expect(mapped.outcomes[0]?.marketId).toBe('mkt-25bps');
    expect(mapped.outcomes[1]?.name).toBe('50+ bps increase');
    expect(mapped.outcomes[2]?.name).toBe('No change');
  });

  it('maps a live crypto binary market and nested data envelope', () => {
    const items = parsePredictionMarketsEnvelope({
      success: true,
      data: {
        data: [
          {
            eventId: 'evt-btc-2026',
            category: 'crypto',
            isLive: true,
            provider: 'Jupiter',
            volumeUsd: 420_000,
            metadata: { title: 'What price will Bitcoin hit in 2026?' },
            markets: [
              {
                marketId: 'mkt-btc-150k',
                pricing: { buyYesPriceUsd: 420_000, buyNoPriceUsd: 580_000 },
              },
            ],
          },
        ],
      },
    });

    expect(items).toHaveLength(1);
    expect(items[0]?.isLive).toBe(true);
    expect(items[0]?.category).toBe('Crypto');
    expect(items[0]?.provider).toBe('Jupiter');
    expect(items[0]?.outcomes[0]?.probabilityPercent).toBe(42);
    expect(items[0]?.outcomes[1]?.probabilityPercent).toBe(58);
  });

  it('maps a sports/esports team matchup event cleanly', () => {
    const mapped = mapJupiterEventToPredict({
      eventId: 'evt-spirit-mouz',
      category: 'sports',
      isLive: true,
      metadata: { title: 'Counter-Strike: Spirit vs MOUZ (BO3) - BLAST Rivals Playoffs' },
      markets: [
        {
          marketId: 'mkt-spirit-mouz',
          isTeamMarket: true,
          pricing: { buyYesPriceUsd: 710_000, buyNoPriceUsd: 290_000 },
        },
      ],
    });

    expect(mapped.category).toBe('Sports');
    expect(mapped.isTeamMarket).toBe(true);
    expect(mapped.isLive).toBe(true);
    expect(mapped.outcomes[0]?.name).toBe('Spirit');
    expect(mapped.outcomes[0]?.probabilityPercent).toBe(71);
    expect(mapped.outcomes[1]?.name).toBe('MOUZ');
    expect(mapped.outcomes[1]?.probabilityPercent).toBe(29);
  });
});
