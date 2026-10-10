import type { ImageProps } from 'expo-image';

export interface SwapToken {
  id: string;
  name: string;
  ticker: string;
  icon: ImageProps['source'];
  priceUsd: number;
  balance: number;
}

export interface SwapQuote {
  inputAmount: number;
  outputAmount: number;
  inputUsd: number;
  outputUsd: number;
  rate: number;
  feePercent: number;
  feeUsd: number;
}
