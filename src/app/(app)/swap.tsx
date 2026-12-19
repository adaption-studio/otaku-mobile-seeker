import { useLocalSearchParams } from 'expo-router';

import type { SwapInitialParams } from '@/features/swap/domain/swapTypes';
import { SwapScreen } from '@/features/swap/screens/SwapScreen';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function SwapRoute() {
  const raw = useLocalSearchParams<{
    inputToken?: string | string[];
    inputMint?: string | string[];
    inputSymbol?: string | string[];
    inputName?: string | string[];
    inputIconUrl?: string | string[];
    inputPriceUsd?: string | string[];
    initialAmount?: string | string[];
    outputToken?: string | string[];
    outputMint?: string | string[];
    outputSymbol?: string | string[];
    outputName?: string | string[];
    outputIconUrl?: string | string[];
    outputPriceUsd?: string | string[];
  }>();

  const initialParams: SwapInitialParams = {
    inputToken: firstParam(raw.inputToken),
    inputMint: firstParam(raw.inputMint),
    inputSymbol: firstParam(raw.inputSymbol),
    inputName: firstParam(raw.inputName),
    inputIconUrl: firstParam(raw.inputIconUrl),
    inputPriceUsd: firstParam(raw.inputPriceUsd),
    initialAmount: firstParam(raw.initialAmount),
    outputToken: firstParam(raw.outputToken),
    outputMint: firstParam(raw.outputMint),
    outputSymbol: firstParam(raw.outputSymbol),
    outputName: firstParam(raw.outputName),
    outputIconUrl: firstParam(raw.outputIconUrl),
    outputPriceUsd: firstParam(raw.outputPriceUsd),
  };

  return <SwapScreen initialParams={initialParams} />;
}
