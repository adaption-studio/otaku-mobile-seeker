import type { CandleData } from '@/features/token-details/domain/tokenTypes';

export type PerpTimeframe = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1d';

export const PERP_TIMEFRAMES: readonly PerpTimeframe[] = [
  '1m',
  '5m',
  '15m',
  '30m',
  '1h',
  '4h',
  '1d',
];

export type PerpDetailTab = 'chart' | 'orderbook' | 'transactions' | 'details';

export type PerpOrderbookMetricMode = 'size' | 'total';

export const PERP_ORDERBOOK_DEPTH = 18;

export type PerpSide = 'long' | 'short';

export type PerpOrderType = 'market' | 'limit';

export interface PerpOrderbookLevel {
  readonly price: number;
  readonly size: number;
  readonly total: number;
}

export interface PerpOrderbook {
  readonly symbol: string;
  readonly bids: PerpOrderbookLevel[];
  readonly asks: PerpOrderbookLevel[];
  readonly midPrice: number;
  readonly spreadUsd: number;
  readonly spreadPct: number;
}

export interface PerpTradeFill {
  readonly id: string;
  readonly symbol: string;
  readonly side: 'buy' | 'sell';
  readonly price: number;
  readonly sizeBase: number;
  readonly notionalUsd: number;
  readonly timestampMs: number;
  readonly signature?: string;
}

export interface PerpMarketDetail {
  readonly symbol: string;
  readonly name: string;
  readonly description: string;
  readonly assetClass: string;
  readonly logoUri?: string;
  readonly markPrice: number;
  readonly oraclePrice?: number;
  readonly openInterestUsd?: number;
  readonly dayVolumeUsd?: number;
  readonly changePercent: number;
  readonly changeAmountUsd: number;
  readonly fundingRateHourlyPct: number;
  readonly maxLeverage: number;
  readonly takerFeePct: number;
  readonly makerFeePct: number;
  readonly candles: CandleData[];
  readonly candleTimestamps: number[];
  readonly prices: number[];
}

export interface PerpAutoCloseConfig {
  readonly takeProfitPct: number | null;
  readonly stopLossPct: number | null;
  readonly takeProfitPrice: number | null;
  readonly stopLossPrice: number | null;
}
