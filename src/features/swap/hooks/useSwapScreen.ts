import { useCallback, useMemo, useState } from 'react';

import { useNotification } from '@/shared/providers/NotificationProvider';
import { MOCK_SWAP_TOKENS } from '../data/mockSwapTokens';
import {
  calculateSwapOutput,
  formatDollarAmount,
  formatSwapAmount,
} from '../domain/swapHelpers';
import type { SwapToken } from '../domain/swapTypes';

export function useSwapScreen(initialTokenTicker?: string) {
  const { showSuccess, showError } = useNotification();

  // Find initial token or default to TICKER
  const defaultInput = useMemo(() => {
    if (initialTokenTicker) {
      const found = MOCK_SWAP_TOKENS.find(
        (t) =>
          t.ticker.toLowerCase() === initialTokenTicker.toLowerCase() ||
          t.id.toLowerCase() === initialTokenTicker.toLowerCase(),
      );

      if (found) return found;
    }

    return MOCK_SWAP_TOKENS[0]!;
  }, [initialTokenTicker]);

  const defaultOutput = useMemo(() => {
    return MOCK_SWAP_TOKENS[1]!; // Solana
  }, []);

  const [inputToken, setInputToken] = useState<SwapToken>(defaultInput);
  const [outputToken, setOutputToken] = useState<SwapToken>(defaultOutput);
  const [inputAmount, setInputAmount] = useState<string>('');
  const [isSwapping, setIsSwapping] = useState<boolean>(false);
  const [pickerTarget, setPickerTarget] = useState<'input' | 'output' | null>(null);

  const parsedInput = useMemo(() => {
    const val = parseFloat(inputAmount);

    return Number.isNaN(val) || val < 0 ? 0 : val;
  }, [inputAmount]);

  // Output calculated from rate and 0.1% fee
  const calculatedOutputTokens = useMemo(() => {
    return calculateSwapOutput(
      parsedInput,
      inputToken.priceUsd,
      outputToken.priceUsd,
      0.001,
    );
  }, [parsedInput, inputToken.priceUsd, outputToken.priceUsd]);

  const outputAmount = useMemo(() => {
    if (parsedInput <= 0) return '0';

    return formatSwapAmount(calculatedOutputTokens);
  }, [parsedInput, calculatedOutputTokens]);

  const inputDollarAmount = useMemo(() => {
    if (parsedInput <= 0) return '$0';

    return formatDollarAmount(parsedInput * inputToken.priceUsd);
  }, [parsedInput, inputToken.priceUsd]);

  const outputDollarAmount = useMemo(() => {
    if (parsedInput <= 0) return '$0.00';

    return formatDollarAmount(calculatedOutputTokens * outputToken.priceUsd);
  }, [parsedInput, calculatedOutputTokens, outputToken.priceUsd]);

  const switchTokens = useCallback(() => {
    setInputToken(outputToken);
    setOutputToken(inputToken);
  }, [inputToken, outputToken]);

  const openPicker = useCallback((target: 'input' | 'output') => {
    setPickerTarget(target);
  }, []);

  const closePicker = useCallback(() => {
    setPickerTarget(null);
  }, []);

  const selectToken = useCallback(
    (token: SwapToken) => {
      if (pickerTarget === 'input') {
        if (token.id === outputToken.id) {
          switchTokens();
        } else {
          setInputToken(token);
        }
      } else if (pickerTarget === 'output') {
        if (token.id === inputToken.id) {
          switchTokens();
        } else {
          setOutputToken(token);
        }
      }

      setPickerTarget(null);
    },
    [pickerTarget, inputToken.id, outputToken.id, switchTokens],
  );

  const executeSwap = useCallback(async () => {
    if (parsedInput <= 0) {
      showError('Swap Error', 'Please enter a valid amount to swap');

      return;
    }

    if (parsedInput > inputToken.balance) {
      showError(
        'Insufficient Balance',
        `You have ${inputToken.balance} ${inputToken.ticker}`,
      );

      return;
    }

    setIsSwapping(true);

    try {
      await new Promise((r) => setTimeout(r, 1200));
      showSuccess(
        'Swap Confirmed',
        `Swapped ${inputAmount} ${inputToken.ticker} for ${outputAmount} ${outputToken.ticker}`,
      );
      setInputAmount('');
    } catch (err: unknown) {
      console.error(
        '[useSwapScreen] Swap transaction error:',
        err instanceof Error ? err.message : String(err)
      );
      showError('Swap Failed', 'Transaction could not be executed');
    } finally {
      setIsSwapping(false);
    }
  }, [
    parsedInput,
    inputToken.balance,
    inputToken.ticker,
    inputAmount,
    outputAmount,
    outputToken.ticker,
    showError,
    showSuccess,
  ]);

  return {
    inputToken,
    outputToken,
    inputAmount,
    setInputAmount,
    outputAmount,
    inputDollarAmount,
    outputDollarAmount,
    switchTokens,
    isSwapping,
    executeSwap,
    pickerTarget,
    openPicker,
    closePicker,
    selectToken,
  };
}
