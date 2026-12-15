import type { CandleData } from '@/features/token-details/domain/tokenTypes';

export type PerpTimeframe = 'LIVE' | '15M' | '1H' | '4H' | '1D' | '1W' | '1M';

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

export interface PerpMarketDetail {
  readonly symbol: string;
  readonly name: string;
  readonly description: string;
  readonly assetClass: string;
  readonly logoUri?: string;
  readonly markPrice: number;
  readonly changePercent: number;
  readonly changeAmountUsd: number;
  readonly fundingRateHourlyPct: number;
  readonly maxLeverage: number;
  readonly takerFeePct: number;
  readonly makerFeePct: number;
  readonly candles: CandleData[];
  readonly prices: number[];
}

export interface PerpAutoCloseConfig {
  readonly takeProfitPct: number | null;
  readonly stopLossPct: number | null;
  readonly takeProfitPrice: number | null;
  readonly stopLossPrice: number | null;
}
