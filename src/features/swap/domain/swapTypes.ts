import type { ImageProps } from 'expo-image';

export interface SwapToken {
  id: string;
  name: string;
  ticker: string;
  icon: ImageProps['source'];
  priceUsd: number;
  balance: number;
  /** SPL mint address (or native SOL mint); absent for legacy bundles. */
  mint?: string;
  /** Token decimals; absent for legacy bundles. */
  decimals?: number;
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
