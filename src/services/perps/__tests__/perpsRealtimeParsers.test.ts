import { describe, expect, test } from 'bun:test';

import {
  applyLiveMidsToPerpPositions,
  parsePhoenixAllMidsMessage,
  parsePhoenixCandleMessage,
  parsePhoenixFillsMessage,
  parsePhoenixL2BookMessage,
  parsePhoenixMarketStatsMessage,
  parsePhoenixTraderStatePositions,
} from '../perpsRealtimeParsers';

describe('Phoenix Trade realtime WebSocket parsers', () => {
  test('parses live l2Book frame with cumulative totals, midPrice, and spread', () => {
    const book = parsePhoenixL2BookMessage(
      {
        channel: 'l2Book',
        coin: 'SOL',
        timestamp: 1797590563,
        bids: [
          [55.2, 100],
          [55.18, 250],
        ],
        asks: [
          [55.22, 40],
          [55.25, 60],
        ],
      },
      'SOL',
    );

    expect(book).not.toBeNull();
    expect(book?.symbol).toBe('SOL');
    expect(book?.midPrice).toBeCloseTo(55.21, 5);
    expect(book?.spreadUsd).toBeCloseTo(0.02, 5);
    expect(book?.bids[1]?.total).toBe(350);
    expect(book?.asks[1]?.total).toBe(100);
  });

  test('parses live fills frame into buy/sell trades with Solana signature and notional', () => {
    const fills = parsePhoenixFillsMessage(
      {
        channel: 'fills',
        symbol: 'BTC',
        fills: [
          {
            marketSymbol: 'BTC',
            baseQty: '-0.0001',
            quoteQty: '4.446',
            price: '44460',
            timestamp: '2026-12-18T10:43:42Z',
            transactionSignature: '4aHJiwCSsyWxsmTJ8A6GdSrd9T8ygcxbeRTaLAftKpWx',
          },
          {
            marketSymbol: 'BTC',
            baseQty: '0.002',
            quoteQty: '-88.92',
            price: '44460',
            timestamp: '2026-12-18T10:43:43Z',
            transactionSignature: '5bKJiwCSsyWxsmTJ8A6GdSrd9T8ygcxbeRTaLAftKpWy',
          },
        ],
      },
      'BTC',
    );

    expect(fills).toHaveLength(2);
    expect(fills[0]?.side).toBe('sell');
    expect(fills[0]?.sizeBase).toBeCloseTo(0.0001, 6);
    expect(fills[0]?.notionalUsd).toBeCloseTo(4.446, 4);
    expect(fills[0]?.signature).toBe('4aHJiwCSsyWxsmTJ8A6GdSrd9T8ygcxbeRTaLAftKpWx');
    expect(fills[1]?.side).toBe('buy');
    expect(fills[1]?.sizeBase).toBeCloseTo(0.002, 6);
  });

  test('parses live singular candle frame and normalizes epoch seconds to ms', () => {
    const tick = parsePhoenixCandleMessage({
      channel: 'candle',
      symbol: 'SOL',
      timeframe: '1m',
      candle: {
        time: 1797590520,
        open: 55.24,
        high: 55.26,
        low: 55.2,
        close: 55.22,
      },
    });

    expect(tick).not.toBeNull();
    expect(tick?.timestampMs).toBe(1797590520000);
    expect(tick?.closePrice).toBe(55.22);
    expect(tick?.candle).toEqual({ open: 55.24, high: 55.26, low: 55.2, close: 55.22 });
  });

  test('parses allMids & marketStatsV2 and updates open perp position mark price & PnL live', () => {
    const mids = parsePhoenixAllMidsMessage({
      channel: 'allMids',
      mids: { SOL: 60, BTC: 42000 },
    });

    expect(mids).toEqual({ SOL: 60, BTC: 42000 });

    const stats = parsePhoenixMarketStatsMessage(
      {
        channel: 'marketStatsV2',
        stats: [
          {
            symbol: 'SOL',
            markPrice: 60,
            oraclePrice: 59.95,
            openInterest: 10_000,
            dayVolumeUsd: 12_500_000,
            currentFundingRate: 0.0001,
          },
        ],
      },
      'SOL-PERP',
    );

    expect(stats?.openInterestUsd).toBe(600_000);
    expect(stats?.dayVolumeUsd).toBe(12_500_000);
    expect(stats?.fundingRateHourlyPct).toBeCloseTo(0.01, 6);

    const parsedPositions = parsePhoenixTraderStatePositions({
      channel: 'traderState',
      authority: 'WalletA',
      subaccounts: [
        {
          subaccountIndex: 0,
          positions: [
            { symbol: 'SOL', side: 'long', size: 10, entryPrice: 55, markPrice: 55, leverage: 5 },
            { symbol: 'BTC', side: 'short', size: 0.1, entryPrice: 44000, markPrice: 44000, leverage: 10 },
          ],
        },
      ],
    });

    expect(parsedPositions).toHaveLength(2);

    const livePositions = applyLiveMidsToPerpPositions(parsedPositions ?? [], mids ?? {});

    expect(livePositions[0]?.markPrice).toBe(60);
    expect(livePositions[0]?.unrealizedPnlUsd).toBeCloseTo(50, 4);
    expect(livePositions[1]?.markPrice).toBe(42000);
    expect(livePositions[1]?.unrealizedPnlUsd).toBeCloseTo(200, 4);
  });

  test('returns null on partial traderState frames without position containers so state is preserved', () => {
    const result = parsePhoenixTraderStatePositions({
      channel: 'traderState',
      authority: 'WalletA',
      messageType: 'heartbeat',
    });

    expect(result).toBeNull();
  });
});
