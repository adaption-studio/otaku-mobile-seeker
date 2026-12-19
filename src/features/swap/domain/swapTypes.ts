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

export interface SwapInitialParams {
  readonly inputToken?: string;
  readonly inputMint?: string;
  readonly inputSymbol?: string;
  readonly inputName?: string;
  readonly inputIconUrl?: string;
  readonly inputPriceUsd?: string;
  readonly initialAmount?: string;
  readonly outputToken?: string;
  readonly outputMint?: string;
  readonly outputSymbol?: string;
  readonly outputName?: string;
  readonly outputIconUrl?: string;
  readonly outputPriceUsd?: string;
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
