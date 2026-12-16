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
import { USDC_MINT } from '@/shared/tokens/tokenMetadata';
import { useWalletTokens } from '@/shared/tokens/useWalletTokens';
import { MOCK_SWAP_TOKENS } from '../data/mockSwapTokens';
import {
  baseUnitsToHumanAmount,
  calculateSwapOutput,
  formatDollarAmount,
  formatSwapAmount,
  humanAmountToBaseUnits,
  sanitizeDecimalInput,
} from '../domain/swapHelpers';
import type { SwapToken } from '../domain/swapTypes';

const SLIPPAGE_BPS = 50;

/** Debounce for the live Jupiter quote request. */
const QUOTE_DEBOUNCE_MS = 350;

function mintOf(token: SwapToken): string {
  return token.mint ?? token.id;
}

/** Reads Jupiter's optional `outUsdValue` (string or number) as a finite USD number. */
function quoteUsd(quote: SwapQuoteResponse): number | null {
  const value = Number(quote.quoteResponse.outUsdValue);

  return Number.isFinite(value) && value > 0 ? value : null;
}

function findMatchingToken(tokens: SwapToken[], current: SwapToken): SwapToken | undefined {
  const targetMint = mintOf(current);

  return tokens.find((token) => mintOf(token) === targetMint || token.id === current.id);
}

export function useSwapScreen(initialTokenTicker?: string) {
  const { showSuccess, showError } = useNotification();
  const { tokens } = useWalletTokens();

  const defaultInput = useMemo(() => {
    if (initialTokenTicker) {
      const found = tokens.find(
        (token) =>
          token.ticker.toLowerCase() === initialTokenTicker.toLowerCase() ||
          token.id.toLowerCase() === initialTokenTicker.toLowerCase() ||
          mintOf(token).toLowerCase() === initialTokenTicker.toLowerCase(),
      );

      if (found) {
        return found;
      }
    }

    return tokens[0] ?? MOCK_SWAP_TOKENS[1] ?? MOCK_SWAP_TOKENS[0]!;
  }, [initialTokenTicker, tokens]);

  const defaultOutput = useMemo(() => {
    const usdcToken = tokens.find(
      (token) => token.mint === USDC_MINT && token.id !== defaultInput.id,
    );

    if (usdcToken !== undefined) {
      return usdcToken;
    }

    return (
      tokens.find((token) => token.id !== defaultInput.id) ??
      MOCK_SWAP_TOKENS[2] ??
      MOCK_SWAP_TOKENS[1]!
    );
  }, [defaultInput.id, tokens]);

  const [inputToken, setInputToken] = useState<SwapToken>(defaultInput);
  const [outputToken, setOutputToken] = useState<SwapToken>(defaultOutput);
  const [inputAmount, setInputAmountState] = useState<string>('');
  const [isSwapping, setIsSwapping] = useState<boolean>(false);
  const [isQuoting, setIsQuoting] = useState<boolean>(false);
  const [quote, setQuote] = useState<SwapQuoteResponse | null>(null);
  const [pickerTarget, setPickerTarget] = useState<'input' | 'output' | null>(null);
  const initializedRef = useRef(false);

  const setInputAmount = useCallback(
    (nextAmount: string) => {
      setInputAmountState(sanitizeDecimalInput(nextAmount, inputToken.decimals ?? 9));
    },
    [inputToken.decimals],
  );

  // Apply initial default tokens once, and continuously sync live prices & balances afterward.
  useEffect(() => {
    if (tokens.length === 0) {
      return;
    }

    if (!initializedRef.current) {
      initializedRef.current = true;
      setInputToken(defaultInput);
      setOutputToken(defaultOutput);

      return;
    }

    setInputToken((prev) => findMatchingToken(tokens, prev) ?? prev);
    setOutputToken((prev) => findMatchingToken(tokens, prev) ?? prev);
  }, [tokens, defaultInput, defaultOutput]);

  const parsedInput = useMemo(() => {
    const val = parseFloat(inputAmount);

    return Number.isNaN(val) || val < 0 ? 0 : val;
  }, [inputAmount]);

  const inputMint = mintOf(inputToken);
  const outputMint = mintOf(outputToken);
  const inputDecimals = inputToken.decimals ?? 9;
  const outputDecimals = outputToken.decimals ?? 6;

  const amountBaseUnits = useMemo(
    () => humanAmountToBaseUnits(inputAmount, inputDecimals),
    [inputAmount, inputDecimals],
  );

  // Live Jupiter quote: intentionally independent of wallet balance so empty wallets still see live quotes.
  useEffect(() => {
    if (amountBaseUnits === null || inputMint === outputMint) {
      setQuote(null);
      setIsQuoting(false);

      return undefined;
    }

    let cancelled = false;

    setIsQuoting(true);

    const timeoutId = setTimeout(() => {
      void (async () => {
        try {
          const next = await getSwapQuote({
            inputMint,
            outputMint,
            amount: amountBaseUnits,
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
        } finally {
          if (!cancelled) {
            setIsQuoting(false);
          }
        }
      })();
    }, QUOTE_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [amountBaseUnits, inputMint, outputMint]);

  const activeQuote = useMemo(() => {
    if (
      quote === null ||
      amountBaseUnits === null ||
      quote.inputMint !== inputMint ||
      quote.outputMint !== outputMint ||
      quote.quoteResponse.inAmount !== amountBaseUnits
    ) {
      return null;
    }

    return quote;
  }, [amountBaseUnits, inputMint, outputMint, quote]);

  const quotedOutputTokens = useMemo(() => {
    if (activeQuote === null) {
      return null;
    }

    return baseUnitsToHumanAmount(activeQuote.quoteResponse.outAmount, outputDecimals);
  }, [activeQuote, outputDecimals]);

  // Fallback estimate only until the live Jupiter quote lands.
  const estimatedOutput = useMemo(() => {
    return calculateSwapOutput(parsedInput, inputToken.priceUsd, outputToken.priceUsd, 0.001);
  }, [parsedInput, inputToken.priceUsd, outputToken.priceUsd]);

  const outputAmount = useMemo(() => {
    if (parsedInput <= 0 || amountBaseUnits === null) {
      return '0';
    }

    return formatSwapAmount(quotedOutputTokens ?? estimatedOutput);
  }, [amountBaseUnits, estimatedOutput, parsedInput, quotedOutputTokens]);

  const inputDollarAmount = useMemo(() => {
    if (parsedInput <= 0) {
      return '$0.00';
    }

    return formatDollarAmount(parsedInput * inputToken.priceUsd);
  }, [parsedInput, inputToken.priceUsd]);

  const outputDollarAmount = useMemo(() => {
    if (parsedInput <= 0 || amountBaseUnits === null) {
      return '$0.00';
    }

    if (activeQuote !== null) {
      const resolvedOut = quotedOutputTokens ?? estimatedOutput;

      return formatDollarAmount(quoteUsd(activeQuote) ?? resolvedOut * outputToken.priceUsd);
    }

    return formatDollarAmount(estimatedOutput * outputToken.priceUsd);
  }, [activeQuote, amountBaseUnits, estimatedOutput, outputToken.priceUsd, parsedInput, quotedOutputTokens]);

  const hasInsufficientBalance = parsedInput > 0 && parsedInput > inputToken.balance;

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
    if (parsedInput <= 0 || amountBaseUnits === null) {
      showError('Swap Error', 'Please enter a valid amount to swap');

      return;
    }

    if (inputMint === outputMint) {
      showError('Swap Error', 'Select two different tokens');

      return;
    }

    if (parsedInput > inputToken.balance) {
      showError('Insufficient Balance', `You have ${inputToken.balance} ${inputToken.ticker}`);

      return;
    }

    setIsSwapping(true);

    try {
      const freshQuote =
        activeQuote ??
        (await getSwapQuote({
          inputMint,
          outputMint,
          amount: amountBaseUnits,
          slippageBps: SLIPPAGE_BPS,
        }));

      // Build the unsigned swap transaction.
      const built = await buildSwapTransaction(freshQuote.quoteResponse);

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

      const receivedHuman = baseUnitsToHumanAmount(
        freshQuote.quoteResponse.outAmount,
        outputDecimals,
      );

      showSuccess(
        'Swap Confirmed',
        `Swapped ${inputAmount} ${inputToken.ticker} → ~${formatSwapAmount(receivedHuman)} ${outputToken.ticker}\n${signature.slice(0, 8)}…`,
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
    activeQuote,
    amountBaseUnits,
    inputAmount,
    inputMint,
    inputToken.balance,
    inputToken.ticker,
    outputDecimals,
    outputMint,
    outputToken.ticker,
    parsedInput,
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
    isQuoting,
    isSwapping,
    hasInsufficientBalance,
    executeSwap,
    pickerTarget,
    openPicker,
    closePicker,
    selectToken,
  };
}
