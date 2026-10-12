import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { authenticate } from '@/services/auth/deviceAuth';
import { signSerializedTransaction } from '@/services/solana/transaction';
import { buildSwapTransaction, getSwapQuote, submitSwapTransaction } from '@/services/token/tokenSwapApi';
import { getPrimaryPublicKey } from '@/services/wallet/signingService';
import { useNotification } from '@/shared/providers/NotificationProvider';
import { useWalletTokens } from '@/shared/tokens/useWalletTokens';
import { MOCK_SWAP_TOKENS } from '../data/mockSwapTokens';
import { calculateSwapOutput, formatDollarAmount, formatSwapAmount } from '../domain/swapHelpers';
import type { SwapToken } from '../domain/swapTypes';

const SLIPPAGE_BPS = 50;

function mintOf(token: SwapToken): string {
  return token.mint ?? token.id;
}

export function useSwapScreen(initialTokenTicker?: string) {
  const { showSuccess, showError } = useNotification();
  const { tokens } = useWalletTokens();

  const defaultInput = useMemo(() => {
    if (initialTokenTicker) {
      const found = tokens.find(
        (token) =>
          token.ticker.toLowerCase() === initialTokenTicker.toLowerCase() ||
          token.id.toLowerCase() === initialTokenTicker.toLowerCase(),
      );

      if (found) return found;
    }

    return tokens[0] ?? MOCK_SWAP_TOKENS[0]!;
  }, [initialTokenTicker, tokens]);

  const defaultOutput = useMemo(() => {
    return tokens[1] ?? MOCK_SWAP_TOKENS[1]!;
  }, [tokens]);

  const [inputToken, setInputToken] = useState<SwapToken>(defaultInput);
  const [outputToken, setOutputToken] = useState<SwapToken>(defaultOutput);
  const [inputAmount, setInputAmount] = useState<string>('');
  const [isSwapping, setIsSwapping] = useState<boolean>(false);
  const [pickerTarget, setPickerTarget] = useState<'input' | 'output' | null>(null);
  const initializedRef = useRef(false);

  // Once real holdings load, replace the placeholder defaults exactly once.
  useEffect(() => {
    if (initializedRef.current || tokens.length === 0) {
      return;
    }

    initializedRef.current = true;
    setInputToken(defaultInput);
    setOutputToken(defaultOutput);
  }, [tokens, defaultInput, defaultOutput]);

  const parsedInput = useMemo(() => {
    const val = parseFloat(inputAmount);

    return Number.isNaN(val) || val < 0 ? 0 : val;
  }, [inputAmount]);

  const calculatedOutputTokens = useMemo(() => {
    return calculateSwapOutput(parsedInput, inputToken.priceUsd, outputToken.priceUsd, 0.001);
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

    if (inputToken.id === outputToken.id) {
      showError('Swap Error', 'Select two different tokens');

      return;
    }

    if (parsedInput > inputToken.balance) {
      showError('Insufficient Balance', `You have ${inputToken.balance} ${inputToken.ticker}`);

      return;
    }

    setIsSwapping(true);

    try {
      // 1. Quote (backend normalizes human amount → base units).
      const quote = await getSwapQuote({
        inputMint: mintOf(inputToken),
        outputMint: mintOf(outputToken),
        amount: parsedInput,
        slippageBps: SLIPPAGE_BPS,
      });

      // 2. Build the unsigned swap transaction.
      const built = await buildSwapTransaction(quote.quoteResponse);

      // 3. Explicit biometric/PIN intent gate before signing.
      const gatePassed = await authenticate('Confirm to swap');

      if (!gatePassed) {
        showError('Authentication Required', 'Confirm with biometrics or PIN to swap.');

        return;
      }

      const publicKey = await getPrimaryPublicKey();

      if (publicKey === null) {
        throw new Error('Unlock your wallet to swap.');
      }

      // 4. Sign the compiled message bytes and submit.
      const signed = await signSerializedTransaction(built.swapTransaction, publicKey);

      const signature = await submitSwapTransaction({
        signedTransaction: signed.signedTransactionBase64,
        jupiterRequestId: built.jupiterRequestId,
      });

      showSuccess(
        'Swap Confirmed',
        `Swapped ${inputAmount} ${inputToken.ticker} → ~${quote.outAmount} ${outputToken.ticker}\n${signature.slice(0, 8)}…`,
      );
      setInputAmount('');
    } catch (cause: unknown) {
      console.error('[useSwapScreen] Swap failed:', cause);
      showError('Swap Failed', cause instanceof Error ? cause.message : 'Transaction could not be executed');
    } finally {
      setIsSwapping(false);
    }
  }, [
    parsedInput,
    inputToken,
    outputToken,
    inputAmount,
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
