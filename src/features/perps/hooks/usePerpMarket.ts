import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  fetchPerpMarketDetail,
  getCachedPerpMarketDetail,
  mapTimeframeToQuery,
  normalizePerpSymbol,
} from '@/services/perps/perpsApi';
import {
  parsePhoenixCandleMessage,
  parsePhoenixFillsMessage,
  parsePhoenixL2BookMessage,
  parsePhoenixMarketStatsMessage,
} from '@/services/perps/perpsRealtimeParsers';
import { fetchPortfolio } from '@/services/portfolio/portfolioApi';
import { walletRealtimeClient } from '@/services/realtime/walletRealtimeClient';
import { generateCandles } from '@/features/token-details/domain/candleHelpers';
import type { CandleData, ChartMode } from '@/features/token-details/domain/tokenTypes';
import { getTimeframeDurationMs } from '../domain/perpChartFormatters';
import {
  PERP_ORDERBOOK_DEPTH,
  type PerpMarketDetail,
  type PerpOrderbook,
  type PerpSide,
  type PerpTimeframe,
  type PerpTradeFill,
} from '../domain/perpTypes';

const MAX_LIVE_TICKS = 60;

const MAX_RECENT_TRADES = 50;

const MAX_CANDLE_BARS = 260;

function hasOrderbookChanged(prev: PerpOrderbook | null, next: PerpOrderbook): boolean {
  if (prev === null) {
    return true;
  }

  if (
    prev.midPrice !== next.midPrice ||
    prev.bids.length !== next.bids.length ||
    prev.asks.length !== next.asks.length
  ) {
    return true;
  }

  const compareCount = Math.min(4, prev.bids.length, next.bids.length);

  for (let i = 0; i < compareCount; i += 1) {
    if (
      prev.bids[i]?.price !== next.bids[i]?.price ||
      prev.bids[i]?.size !== next.bids[i]?.size ||
      prev.asks[i]?.price !== next.asks[i]?.price ||
      prev.asks[i]?.size !== next.asks[i]?.size
    ) {
      return true;
    }
  }

  return false;
}

function mergeIncomingTrades(
  previous: PerpTradeFill[],
  incoming: readonly PerpTradeFill[],
): PerpTradeFill[] {
  if (incoming.length === 0) {
    return previous;
  }

  const seen = new Set<string>();
  const merged: PerpTradeFill[] = [];

  for (const fill of incoming) {
    if (seen.has(fill.id)) {
      continue;
    }

    seen.add(fill.id);
    merged.push(fill);

    if (merged.length >= MAX_RECENT_TRADES) {
      return merged;
    }
  }

  for (const fill of previous) {
    if (seen.has(fill.id)) {
      continue;
    }

    seen.add(fill.id);
    merged.push(fill);

    if (merged.length >= MAX_RECENT_TRADES) {
      break;
    }
  }

  return merged;
}

export function usePerpMarket(rawSymbol: string) {
  const symbol = useMemo(() => normalizePerpSymbol(rawSymbol || 'SOL'), [rawSymbol]);
  const initialCached = useMemo(() => getCachedPerpMarketDetail(symbol, '15m'), [symbol]);

  const [timeframe, setTimeframe] = useState<PerpTimeframe>('15m');
  const [chartMode, setChartMode] = useState<ChartMode>('candles');
  const [scrubbedPrice, setScrubbedPrice] = useState<number | null>(null);
  const [market, setMarket] = useState<PerpMarketDetail | null>(() => initialCached?.detail ?? null);

  const [orderbook, setOrderbook] = useState<PerpOrderbook | null>(
    () => initialCached?.orderbook ?? null,
  );

  const [trades, setTrades] = useState<PerpTradeFill[]>([]);
  const [liveMarkPrice, setLiveMarkPrice] = useState<number | null>(null);
  const [liveTicks, setLiveTicks] = useState<number[]>([]);
  const [isChartLoading, setIsChartLoading] = useState(() => initialCached === undefined);

  const [isRealtimeConnected, setIsRealtimeConnected] = useState(() =>
    walletRealtimeClient.isConnected(),
  );

  const [orderSheetSide, setOrderSheetSide] = useState<PerpSide | null>(null);
  const [usdcBalance, setUsdcBalance] = useState(0);
  const requestRef = useRef(0);
  const orderbookRef = useRef<PerpOrderbook | null>(orderbook);
  orderbookRef.current = orderbook;

  // Initial HTTP hydration (historical candles, metadata, initial book snapshot).
  const loadMarket = useCallback(async (sym: string, tf: PerpTimeframe) => {
    const reqId = ++requestRef.current;
    const cached = getCachedPerpMarketDetail(sym, tf);

    if (cached !== undefined) {
      setMarket(cached.detail);

      if (orderbookRef.current === null) {
        setOrderbook(cached.orderbook);
      }

      setIsChartLoading(false);

      return;
    }

    setIsChartLoading(true);

    try {
      const { detail, orderbook: nextBook } = await fetchPerpMarketDetail(sym, tf);

      if (requestRef.current === reqId) {
        setMarket(detail);

        if (orderbookRef.current === null || orderbookRef.current.symbol !== sym) {
          setOrderbook(nextBook);
        }

        if (nextBook.midPrice > 0) {
          setLiveMarkPrice((prev) => prev ?? nextBook.midPrice);
        }
      }
    } catch (cause: unknown) {
      console.warn('[usePerpMarket] Failed to load perp market:', cause);
    } finally {
      if (requestRef.current === reqId) {
        setIsChartLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    setScrubbedPrice(null);
    setLiveTicks([]);
    void loadMarket(symbol, timeframe);
  }, [symbol, timeframe, loadMarket]);

  // Reset trades & live mark when navigating to a different perp market.
  useEffect(() => {
    setTrades([]);
    setLiveMarkPrice(null);
  }, [symbol]);

  // Track WebSocket connection state for live status indicator.
  useEffect(() => {
    setIsRealtimeConnected(walletRealtimeClient.isConnected());

    return walletRealtimeClient.subscribeStatus(setIsRealtimeConnected);
  }, []);

  // Real-time Phoenix WebSocket streams: l2Book, fills (transactions), and marketStatsV2.
  useEffect(() => {
    const unsubBook = walletRealtimeClient.subscribeChannel(
      { channel: 'l2Book', symbol },
      (payload) => {
        const nextBook = parsePhoenixL2BookMessage(payload, symbol, PERP_ORDERBOOK_DEPTH);

        if (nextBook === null) {
          return;
        }

        if (hasOrderbookChanged(orderbookRef.current, nextBook)) {
          setOrderbook(nextBook);
        }

        if (nextBook.midPrice > 0) {
          setLiveMarkPrice((prev) => (prev === nextBook.midPrice ? prev : nextBook.midPrice));
          setLiveTicks((prev) => {
            const last = prev[prev.length - 1];

            if (last === nextBook.midPrice && prev.length >= 2) {
              return prev;
            }

            const next = [...prev, nextBook.midPrice];

            return next.length > MAX_LIVE_TICKS ? next.slice(-MAX_LIVE_TICKS) : next;
          });
        }
      },
    );

    const unsubFills = walletRealtimeClient.subscribeChannel(
      { channel: 'fills', symbol },
      (payload) => {
        const incoming = parsePhoenixFillsMessage(payload, symbol);

        if (incoming.length === 0) {
          return;
        }

        setTrades((prev) => mergeIncomingTrades(prev, incoming));

        const latestTrade = incoming[0];

        if (latestTrade !== undefined && latestTrade.price > 0) {
          setLiveMarkPrice(latestTrade.price);
        }
      },
    );

    const unsubStats = walletRealtimeClient.subscribeChannel(
      { channel: 'marketStatsV2' },
      (payload) => {
        const patch = parsePhoenixMarketStatsMessage(payload, symbol);

        if (patch === null) {
          return;
        }

        if (patch.markPrice !== undefined && patch.markPrice > 0) {
          setLiveMarkPrice((prev) => prev ?? patch.markPrice ?? null);
        }

        setMarket((prev) => {
          if (prev === null || prev.symbol !== symbol) {
            return prev;
          }

          return {
            ...prev,
            markPrice: patch.markPrice ?? prev.markPrice,
            oraclePrice: patch.oraclePrice ?? prev.oraclePrice,
            openInterestUsd: patch.openInterestUsd ?? prev.openInterestUsd,
            dayVolumeUsd: patch.dayVolumeUsd ?? prev.dayVolumeUsd,
            fundingRateHourlyPct: patch.fundingRateHourlyPct ?? prev.fundingRateHourlyPct,
          };
        });
      },
    );

    return () => {
      unsubBook();
      unsubFills();
      unsubStats();
    };
  }, [symbol]);

  // Real-time Phoenix candles stream matching the selected timeframe.
  const wsCandleTimeframe = useMemo(() => mapTimeframeToQuery(timeframe).timeframe, [timeframe]);

  useEffect(() => {
    const unsubCandles = walletRealtimeClient.subscribeChannel(
      { channel: 'candles', symbol, timeframe: wsCandleTimeframe },
      (payload) => {
        const tick = parsePhoenixCandleMessage(payload);

        if (tick === null) {
          return;
        }

        setLiveMarkPrice(tick.closePrice);
        setMarket((prev) => {
          if (prev === null || prev.symbol !== symbol) {
            return prev;
          }

          const prevCandles = prev.candles;
          const prevTimes = prev.candleTimestamps;
          const lastIdx = prevCandles.length - 1;
          const lastTs = lastIdx >= 0 ? prevTimes[lastIdx] : undefined;

          let nextCandles: CandleData[];
          let nextTimes: number[];

          if (lastIdx >= 0 && lastTs !== undefined && lastTs === tick.timestampMs) {
            nextCandles = prevCandles.slice();
            nextCandles[lastIdx] = tick.candle;
            nextTimes = prevTimes;
          } else if (lastTs === undefined || tick.timestampMs > lastTs) {
            nextCandles = [...prevCandles, tick.candle].slice(-MAX_CANDLE_BARS);
            nextTimes = [...prevTimes, tick.timestampMs].slice(-MAX_CANDLE_BARS);
          } else {
            return prev;
          }

          const nextPrices = nextCandles.map((bar) => bar.close);

          return {
            ...prev,
            markPrice: tick.closePrice,
            candles: nextCandles,
            candleTimestamps: nextTimes,
            prices: nextPrices.length >= 2 ? nextPrices : prev.prices,
          };
        });
      },
    );

    return unsubCandles;
  }, [symbol, wsCandleTimeframe]);

  const currentPrice = scrubbedPrice ?? liveMarkPrice ?? market?.markPrice ?? 0;

  const livePrices = useMemo<number[]>(() => {
    const base = market?.prices ?? [];

    if (timeframe === '1m' && liveTicks.length >= 2) {
      return [...base.slice(-20), ...liveTicks].slice(-MAX_LIVE_TICKS);
    }

    if (base.length === 0) {
      return liveMarkPrice !== null && liveMarkPrice > 0 ? [liveMarkPrice, liveMarkPrice] : [];
    }

    if (liveMarkPrice === null || liveMarkPrice <= 0) {
      return base;
    }

    const updated = base.slice();
    updated[updated.length - 1] = liveMarkPrice;

    return updated;
  }, [market?.prices, timeframe, liveTicks, liveMarkPrice]);

  const liveCandles = useMemo<CandleData[]>(() => {
    const base = market?.candles ?? [];

    if (base.length === 0) {
      return livePrices.length >= 2 ? generateCandles(livePrices, 24) : [];
    }

    if (liveMarkPrice === null || liveMarkPrice <= 0) {
      return base;
    }

    const last = base[base.length - 1];

    const updatedLast: CandleData = {
      open: last.open,
      high: Math.max(last.high, liveMarkPrice),
      low: Math.min(last.low, liveMarkPrice),
      close: liveMarkPrice,
    };

    return [...base.slice(0, -1), updatedLast];
  }, [market?.candles, liveMarkPrice, livePrices]);

  const liveCandleTimestamps = useMemo<number[]>(() => {
    const rawTimes = market?.candleTimestamps ?? [];

    if (rawTimes.length === liveCandles.length && rawTimes.length > 0) {
      return rawTimes;
    }

    if (liveCandles.length === 0) {
      return [];
    }

    const nowMs = Date.now();
    const stepMs = getTimeframeDurationMs(timeframe);
    const synthesized: number[] = [];

    for (let idx = 0; idx < liveCandles.length; idx += 1) {
      const barsBack = liveCandles.length - 1 - idx;

      synthesized.push(nowMs - barsBack * stepMs);
    }

    return synthesized;
  }, [market?.candleTimestamps, liveCandles, timeframe]);

  const initialPrice = livePrices[0] ?? currentPrice;

  const currentChangeAmount = useMemo(() => {
    if (initialPrice > 0 && currentPrice > 0) {
      return currentPrice - initialPrice;
    }

    return market?.changeAmountUsd ?? 0;
  }, [currentPrice, initialPrice, market?.changeAmountUsd]);

  const currentChangePercent = useMemo(() => {
    if (initialPrice > 0 && currentPrice > 0) {
      return ((currentPrice - initialPrice) / initialPrice) * 100;
    }

    return market?.changePercent ?? 0;
  }, [currentPrice, initialPrice, market?.changePercent]);

  const openOrderSheet = useCallback((side: PerpSide) => {
    setOrderSheetSide(side);
    void fetchPortfolio()
      .then((portfolio) => {
        const usdc = portfolio.items.find((item) => item.symbol.toUpperCase() === 'USDC');

        if (usdc !== undefined) {
          setUsdcBalance(usdc.balance);
        }
      })
      .catch(() => {});
  }, []);

  const closeOrderSheet = useCallback(() => {
    setOrderSheetSide(null);
  }, []);

  const selectTimeframe = useCallback(
    (nextTf: PerpTimeframe) => {
      if (nextTf === timeframe) {
        return;
      }

      const cached = getCachedPerpMarketDetail(symbol, nextTf);

      setTimeframe(nextTf);
      setScrubbedPrice(null);

      if (cached !== undefined) {
        setMarket(cached.detail);
        setIsChartLoading(false);
      } else {
        setIsChartLoading(true);
      }
    },
    [symbol, timeframe],
  );

  return {
    symbol,
    market,
    orderbook,
    trades,
    livePrices,
    liveCandles,
    liveCandleTimestamps,
    timeframe,
    setTimeframe: selectTimeframe,
    chartMode,
    setChartMode,
    isChartLoading,
    isRealtimeConnected,
    currentPrice,
    currentChangePercent,
    currentChangeAmount,
    setScrubbedPrice,
    orderSheetSide,
    usdcBalance,
    openOrderSheet,
    closeOrderSheet,
  };
}
