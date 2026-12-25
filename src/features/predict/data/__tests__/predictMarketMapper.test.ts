import { describe, expect, it } from 'bun:test';

import {
  buildLiveChartDataFromHistory,
  mapPantaMarketToExtendedDetail,
} from '../predictMarketMapper';

describe('predictMarketMapper', () => {
  it('filters closed milestone markets when open markets exist and computes midpoint probability while preserving ask button cents', () => {
    const detail = mapPantaMarketToExtendedDetail({
      eventId: 'POLY-1406380',
      category: 'culture',
      isActive: true,
      volumeUsd: '139000000000',
      metadata: {
        title: 'Next Bond girl?',
      },
      markets: [
        {
          marketId: 'POLY-CLOSED-JAN',
          title: 'January 31',
          status: 'closed',
          pricing: { buyYesPriceUsd: 0, sellYesPriceUsd: 0, buyNoPriceUsd: 0 },
        },
        {
          marketId: 'POLY-7108387',
          title: 'Margot Robbie',
          status: 'open',
          pricing: {
            buyYesPriceUsd: 300_000,
            sellYesPriceUsd: 31_000,
            buyNoPriceUsd: 969_000,
            volume: 2400,
          },
        },
        {
          marketId: 'POLY-7108380',
          title: 'Margaret Qualley',
          status: 'open',
          pricing: {
            buyYesPriceUsd: 260_000,
            sellYesPriceUsd: 240_000,
            buyNoPriceUsd: 760_000,
            volume: 19100,
          },
        },
      ],
    });

    expect(detail.outcomes.map((o) => o.id)).toEqual(['POLY-7108380', 'POLY-7108387']);
    expect(detail.outcomes[0]?.probabilityPercent).toBe(25);
    expect(detail.outcomes[0]?.yesPriceCents).toBe(26);
    expect(detail.outcomes[1]?.probabilityPercent).toBe(17);
    expect(detail.outcomes[1]?.yesPriceCents).toBe(30);
    expect(detail.outcomes[1]?.noPriceCents).toBe(96.9);
  });

  it('backfills any missing top-3 legend outcome in buildLiveChartDataFromHistory so no chart line vanishes', () => {
    const outcomes = [
      {
        id: 'POLY-1',
        marketId: 'POLY-1',
        name: 'Outcome One',
        multiplier: '3.3x',
        probabilityPercent: 30,
        yesPriceCents: 30,
        noPriceCents: 70,
        color: '#A3E635',
        avatarLetter: 'O',
      },
      {
        id: 'POLY-2',
        marketId: 'POLY-2',
        name: 'Outcome Two',
        multiplier: '4.0x',
        probabilityPercent: 25,
        yesPriceCents: 25,
        noPriceCents: 75,
        color: '#38BDF8',
        avatarLetter: 'O',
      },
    ];

    const chart = buildLiveChartDataFromHistory(
      {
        eventId: 'POLY-TEST',
        timeframe: 'ALL',
        series: [
          {
            marketId: 'POLY-2',
            name: 'Outcome Two',
            currentPct: 25,
            points: [
              { t: 1000, p: 20 },
              { t: 2000, p: 25 },
            ],
          },
        ],
      },
      outcomes,
    );

    expect(chart).not.toBeNull();

    for (const pt of chart?.points ?? []) {
      expect(Number.isFinite(pt['POLY-1'])).toBe(true);
      expect(Number.isFinite(pt['POLY-2'])).toBe(true);
    }
  });
});
