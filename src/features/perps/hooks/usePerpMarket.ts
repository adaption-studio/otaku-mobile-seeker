import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  fetchPerpMarketDetail,
  fetchPerpOrderbook,
  getCachedPerpMarketDetail,
  normalizePerpSymbol,
} from '@/services/perps/perpsApi';
import { fetchPortfolio } from '@/services/portfolio/portfolioApi';
import { generateCandles } from '@/features/token-details/domain/candleHelpers';
import type { CandleData, ChartMode } from '@/features/token-details/domain/tokenTypes';
import type {
  PerpMarketDetail,
  PerpOrderbook,
  PerpSide,
  PerpTimeframe,
} from '../domain/perpTypes';

const ORDERBOOK_POLL_MS = 2_000;

const MAX_LIVE_TICKS = 60;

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

  const prevBid = prev.bids[0];
  const nextBid = next.bids[0];
  const prevAsk = prev.asks[0];
  const nextAsk = next.asks[0];

  return (
    prevBid?.price !== nextBid?.price ||
    prevBid?.size !== nextBid?.size ||
    prevAsk?.price !== nextAsk?.price ||
    prevAsk?.size !== nextAsk?.size
  );
}

export function usePerpMarket(rawSymbol: string) {
  const symbol = useMemo(() => normalizePerpSymbol(rawSymbol || 'SOL'), [rawSymbol]);
  const initialCached = useMemo(() => getCachedPerpMarketDetail(symbol, '1D'), [symbol]);

  const [timeframe, setTimeframe] = useState<PerpTimeframe>('1D');
  const [chartMode, setChartMode] = useState<ChartMode>('line');
  const [scrubbedPrice, setScrubbedPrice] = useState<number | null>(null);
  const [market, setMarket] = useState<PerpMarketDetail | null>(() => initialCached?.detail ?? null);

  const [orderbook, setOrderbook] = useState<PerpOrderbook | null>(
    () => initialCached?.orderbook ?? null,
  );

  const [liveMarkPrice, setLiveMarkPrice] = useState<number | null>(null);
  const [liveTicks, setLiveTicks] = useState<number[]>([]);
  const [isChartLoading, setIsChartLoading] = useState(() => initialCached === undefined);
  const [orderSheetSide, setOrderSheetSide] = useState<PerpSide | null>(null);
  const [usdcBalance, setUsdcBalance] = useState(0);
  const requestRef = useRef(0);
  const orderbookRef = useRef<PerpOrderbook | null>(orderbook);
  orderbookRef.current = orderbook;

  const loadMarket = useCallback(async (sym: string, tf: PerpTimeframe) => {
    const reqId = ++requestRef.current;
    const cached = getCachedPerpMarketDetail(sym, tf);

    if (cached !== undefined) {
      setMarket(cached.detail);
      setOrderbook(cached.orderbook);
      setIsChartLoading(false);

      return;
    }

    setIsChartLoading(true);

    try {
      const { detail, orderbook: nextBook } = await fetchPerpMarketDetail(sym, tf);

      if (requestRef.current === reqId) {
        setMarket(detail);
        setOrderbook(nextBook);

        if (nextBook.midPrice > 0) {
          setLiveMarkPrice(nextBook.midPrice);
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

  useEffect(() => {
    const timer = setInterval(() => {
      void fetchPerpOrderbook(symbol)
        .then((nextBook) => {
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
        })
        .catch(() => {});
    }, ORDERBOOK_POLL_MS);

    return () => clearInterval(timer);
  }, [symbol]);

  const currentPrice = scrubbedPrice ?? liveMarkPrice ?? market?.markPrice ?? 0;

  const livePrices = useMemo<number[]>(() => {
    const base = market?.prices ?? [];

    if (timeframe === 'LIVE' && liveTicks.length >= 2) {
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

  return {
    symbol,
    market,
    orderbook,
    livePrices,
    liveCandles,
    timeframe,
    setTimeframe,
    chartMode,
    setChartMode,
    isChartLoading,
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
