import { describe, expect, it } from 'bun:test';

import {
  filterAndRankPerpMarkets,
  formatFundingRatePercent,
  formatOpenInterestUsd,
  formatPerpSymbol,
  mapBulkMarketToPerp,
  mapBulkStatsToPerps,
  mapPhoenixCatalogToDiscoverPerps,
  resolvePerpUnderlyingName,
} from '../perpMarketMapper';

describe('perpMarketMapper', () => {
  it('formats perp symbols and underlying names cleanly', () => {
    expect(formatPerpSymbol('SOL-USD')).toBe('SOL-PERP');
    expect(formatPerpSymbol('bonk-usd')).toBe('BONK-PERP');
    expect(resolvePerpUnderlyingName('SOL')).toBe('Solana');
    expect(resolvePerpUnderlyingName('WIF')).toBe('dogwifhat');
    expect(resolvePerpUnderlyingName('kBONK')).toBe('Bonk');
    expect(resolvePerpUnderlyingName('PUMP')).toBe('Pump.fun');
    expect(resolvePerpUnderlyingName('CUSTOM')).toBe('CUSTOM');
  });

  it('formats signed hourly funding rates to three decimals', () => {
    expect(formatFundingRatePercent(0.009)).toBe('+0.009%');
    expect(formatFundingRatePercent(-0.006)).toBe('-0.006%');
    expect(formatFundingRatePercent(0)).toBe('0.000%');
  });

  it('formats compact open interest in USD', () => {
    expect(formatOpenInterestUsd(132_400_000)).toBe('$132M');
    expect(formatOpenInterestUsd(22_600_000)).toBe('$22.6M');
    expect(formatOpenInterestUsd(9_800_000)).toBe('$9.8M');
    expect(formatOpenInterestUsd(244_300)).toBe('$244K');
  });

  it('merges Bulk stats and ticker payloads into sorted perp rows', () => {
    const tickers = new Map([
      [
        'SOL-USD',
        {
          symbol: 'SOL-USD',
          markPrice: 66.48,
          priceChangePercent: -5.92,
          openInterest: 1_985_559.56,
          fundingRate: 0.00009,
          quoteVolume: 50_000_000,
        },
      ],
    ]);

    const sol = mapBulkMarketToPerp(
      {
        symbol: 'SOL-USD',
        markPrice: 66.4,
        openInterest: 100,
        fundingRate: 0.00001,
        quoteVolume: 48_000_000,
      },
      tickers.get('SOL-USD'),
    );

    expect(sol.symbol).toBe('SOL-PERP');
    expect(sol.underlyingName).toBe('Solana');
    expect(sol.markPriceUsd).toBe(66.48);
    expect(sol.priceChangePercent).toBe(-5.92);
    expect(sol.fundingRatePercent).toBeCloseTo(0.009, 6);
    expect(sol.openInterestUsd).toBeGreaterThan(130_000_000);

    const list = mapBulkStatsToPerps(
      [
        { symbol: 'DEAD-USD', markPrice: 0, quoteVolume: 100 },
        {
          symbol: 'ETH-USD',
          markPrice: 2968,
          quoteVolume: 10_000_000,
          openInterest: 1000,
          fundingRate: -0.00006,
        },
        {
          symbol: 'SOL-USD',
          markPrice: 66.4,
          quoteVolume: 48_000_000,
          openInterest: 100,
          fundingRate: 0.00001,
        },
      ],
      tickers,
    );

    expect(list).toHaveLength(2);
    expect(list[0]?.symbol).toBe('SOL-PERP');
    expect(list[1]?.symbol).toBe('ETH-PERP');
  });

  it('maps full Phoenix 124-market catalog (including PUMP negative decimals and FX) and searches multi-word queries', () => {
    const mapped = mapPhoenixCatalogToDiscoverPerps({
      success: true,
      data: {
        markets: [
          {
            symbol: 'PUMP',
            marketStatus: 'active',
            baseLotsDecimals: -2,
            metadata: {
              name: 'Pump.fun',
              assetClass: 'crypto',
              logoUri: 'https://phoenixcdn.trade/logos/PUMP.svg',
              classifications: ['solana', 'defi'],
            },
            statsSnapshot: { openInterestBaseLots: '169737' },
          },
          {
            symbol: 'kBONK',
            marketStatus: 'active',
            baseLotsDecimals: -2,
            metadata: {
              name: 'Bonk',
              assetClass: 'crypto',
              logoUri: 'https://phoenixcdn.trade/logos/KBONK.svg',
              classifications: ['meme'],
            },
            statsSnapshot: { openInterestBaseLots: '200000' },
          },
          {
            symbol: 'EURUSD',
            marketStatus: 'active',
            baseLotsDecimals: 1,
            metadata: {
              name: 'Euro',
              assetClass: null,
              logoUri: 'https://phoenixcdn.trade/logos/EURUSD.svg',
              classifications: ['fx'],
            },
            statsSnapshot: { openInterestBaseLots: '5000000' },
          },
        ],
        stats: {
          series: [
            {
              symbol: 'PUMP',
              points: [
                { timestamp: 1_797_760_800, markPrice: '0.00250', fundingRate: '0.12' },
                { timestamp: 1_797_847_201, markPrice: '0.00275', fundingRate: '0.15' },
              ],
            },
            {
              symbol: 'KBONK',
              points: [{ timestamp: 1_797_847_201, markPrice: '0.015', fundingRate: '-0.05' }],
            },
            {
              symbol: 'EURUSD',
              points: [{ timestamp: 1_797_847_201, markPrice: '1.06884', fundingRate: '0.01' }],
            },
          ],
        },
      },
    });

    expect(mapped).toHaveLength(3);

    const pumpHit = filterAndRankPerpMarkets(mapped, 'pump token');

    expect(pumpHit).toHaveLength(1);
    expect(pumpHit[0]?.symbol).toBe('PUMP-PERP');
    expect(pumpHit[0]?.markPriceUsd).toBeCloseTo(0.00275, 6);
    expect(pumpHit[0]?.priceChangePercent).toBeCloseTo(10, 2);
    expect(pumpHit[0]?.openInterestUsd).toBeCloseTo(16_973_700 * 0.00275, 0);

    expect(filterAndRankPerpMarkets(mapped, '$pump perp')[0]?.symbol).toBe('PUMP-PERP');
    expect(filterAndRankPerpMarkets(mapped, 'bonk coin')[0]?.symbol).toBe('kBONK-PERP');
    expect(filterAndRankPerpMarkets(mapped, 'forex')[0]?.symbol).toBe('EURUSD-PERP');
  });
});
