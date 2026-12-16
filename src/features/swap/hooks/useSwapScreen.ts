import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { authenticate } from '@/services/auth/deviceAuth';
import { signSerializedTransaction } from '@/services/solana/transaction';
import {
  buildSwapTransaction,
  getSwapQuote,
  submitSwapTransaction,
  type SwapQuote as SwapQuoteResponse,
} from '@/services/token/tokenSwapApi';
import { getPrimaryPublicKey } from '@/services/wallet/signingService';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import { useNotification } from '@/shared/providers/NotificationProvider';
import { useWalletTokens } from '@/shared/tokens/useWalletTokens';
import { MOCK_SWAP_TOKENS } from '../data/mockSwapTokens';
import {
  calculateSwapOutput,
  formatDollarAmount,
  formatSwapAmount,
  sanitizeDecimalInput,
} from '../domain/swapHelpers';
import type { SwapToken } from '../domain/swapTypes';

const SLIPPAGE_BPS = 50;

/** Debounce for the live quote request (matches the legacy app). */
const QUOTE_DEBOUNCE_MS = 500;

function mintOf(token: SwapToken): string {
  return token.mint ?? token.id;
}

/** Reads Jupiter's optional `outUsdValue` (string or number) as a finite USD number. */
function quoteUsd(quote: SwapQuoteResponse): number | null {
  const value = Number(quote.quoteResponse.outUsdValue);

  return Number.isFinite(value) && value > 0 ? value : null;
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
  const [inputAmount, setInputAmountState] = useState<string>('');

  const setInputAmount = useCallback(
    (nextAmount: string) => {
      setInputAmountState(sanitizeDecimalInput(nextAmount, inputToken.decimals ?? 9));
    },
    [inputToken.decimals],
  );

  const [isSwapping, setIsSwapping] = useState<boolean>(false);
  const [quote, setQuote] = useState<SwapQuoteResponse | null>(null);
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

  const inputMint = mintOf(inputToken);
  const outputMint = mintOf(outputToken);

  // Live quote: the receive amount is Jupiter's real output, not a price ratio.
  useEffect(() => {
    if (parsedInput <= 0 || inputMint === outputMint) {
      setQuote(null);

      return undefined;
    }

    let cancelled = false;

    const timeoutId = setTimeout(() => {
      void (async () => {
        try {
          const next = await getSwapQuote({
            inputMint,
            outputMint,
            amount: parsedInput,
            slippageBps: SLIPPAGE_BPS,
          });

          if (!cancelled) {
            setQuote(next);
          }
        } catch (cause) {
          if (!cancelled) {
            console.warn('[useSwapScreen] Quote failed:', cause);
            setQuote(null);
          }
        }
      })();
    }, QUOTE_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [parsedInput, inputMint, outputMint]);

  // Fallback estimate only until the first quote lands.
  const estimatedOutput = useMemo(() => {
    return calculateSwapOutput(parsedInput, inputToken.priceUsd, outputToken.priceUsd, 0.001);
  }, [parsedInput, inputToken.priceUsd, outputToken.priceUsd]);

  const outputAmount = useMemo(() => {
    if (parsedInput <= 0) return '0';

    return formatSwapAmount(quote !== null ? quote.outAmount : estimatedOutput);
  }, [parsedInput, quote, estimatedOutput]);

  const inputDollarAmount = useMemo(() => {
    if (parsedInput <= 0) return '$0';

    return formatDollarAmount(parsedInput * inputToken.priceUsd);
  }, [parsedInput, inputToken.priceUsd]);

  const outputDollarAmount = useMemo(() => {
    if (parsedInput <= 0) return '$0.00';

    if (quote !== null) {
      return formatDollarAmount(quoteUsd(quote) ?? quote.outAmount * outputToken.priceUsd);
    }

    return formatDollarAmount(estimatedOutput * outputToken.priceUsd);
  }, [parsedInput, quote, estimatedOutput, outputToken.priceUsd]);

  const switchTokens = useCallback(() => {
    setInputToken(outputToken);
    setOutputToken(inputToken);
    setInputAmountState((prev) => sanitizeDecimalInput(prev, outputToken.decimals ?? 9));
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
          setInputAmountState((prev) => sanitizeDecimalInput(prev, token.decimals ?? 9));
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
      // Reuse the live quote when it still matches the current pair and amount,
      // otherwise request a fresh one (the backend cache makes this cheap).
      const activeQuote =
        quote !== null &&
        quote.inputMint === inputMint &&
        quote.outputMint === outputMint &&
        quote.inAmount === parsedInput
          ? quote
          : await getSwapQuote({
              inputMint,
              outputMint,
              amount: parsedInput,
              slippageBps: SLIPPAGE_BPS,
            });

      // Build the unsigned swap transaction.
      const built = await buildSwapTransaction(activeQuote.quoteResponse);

      // Explicit biometric/PIN intent gate before signing (Seeker Connect prompts Seed Vault directly).
      if (!walletAccountService.isSeekerConnectMode()) {
        const gatePassed = await authenticate('Confirm to swap');

        if (!gatePassed) {
          showError('Authentication Required', 'Confirm with biometrics or PIN to swap.');

          return;
        }
      }

      const publicKey = await getPrimaryPublicKey();

      if (publicKey === null) {
        throw new Error('Unlock your wallet to swap.');
      }

      // Sign the compiled message bytes and submit.
      const signed = await signSerializedTransaction(built.swapTransaction, publicKey);

      const signature = await submitSwapTransaction({
        signedTransaction: signed.signedTransactionBase64,
        jupiterRequestId: built.jupiterRequestId,
      });

      showSuccess(
        'Swap Confirmed',
        `Swapped ${inputAmount} ${inputToken.ticker} → ~${activeQuote.outAmount} ${outputToken.ticker}\n${signature.slice(0, 8)}…`,
      );
      setInputAmountState('');
      setQuote(null);
    } catch (cause) {
      console.error('[useSwapScreen] Swap failed:', cause);
      showError('Swap Failed', cause instanceof Error ? cause.message : 'Transaction could not be executed');
    } finally {
      setIsSwapping(false);
    }
  }, [
    parsedInput,
    inputToken,
    outputToken,
    inputMint,
    outputMint,
    inputAmount,
    quote,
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
