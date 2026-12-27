import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { tokenRepository } from '@/features/token-details/data/tokenRepository';
import { authenticate } from '@/services/auth/deviceAuth';
import { rpcClient } from '@/services/solana/rpcClient';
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
import {
  GENERIC_TOKEN_ICON,
  metadataByMint,
  NATIVE_SOL_MINT,
  USDC_MINT,
} from '@/shared/tokens/tokenMetadata';
import { useWalletTokens } from '@/shared/tokens/useWalletTokens';
import type { AmountQuickPreset } from '../components/TokenAmountCard';
import { MOCK_SWAP_TOKENS } from '../data/mockSwapTokens';
import {
  baseUnitsToHumanAmount,
  calculateSwapOutput,
  computeQuickFillAmount,
  formatDollarAmount,
  formatSwapAmount,
  humanAmountToBaseUnits,
  isNativeSolAsset,
  sanitizeDecimalInput,
  SWAP_SOL_FEE_RESERVE,
} from '../domain/swapHelpers';
import {
  isValidSolanaMint,
  mintOf,
  resolveInitialSwapPair,
} from '../domain/swapPairResolution';
import type { SwapInitialParams, SwapToken } from '../domain/swapTypes';

const SLIPPAGE_BPS = 50;

/** Debounce for the live Jupiter quote request. */
const QUOTE_DEBOUNCE_MS = 350;

const mintDecimalsCache = new Map<string, number>([
  [NATIVE_SOL_MINT, 9],
  [USDC_MINT, 6],
]);

/** Reads Jupiter's optional `outUsdValue` (string or number) as a finite USD number. */
function quoteUsd(quote: SwapQuoteResponse): number | null {
  const value = Number(quote.quoteResponse.outUsdValue);

  return Number.isFinite(value) && value > 0 ? value : null;
}

function mergeWithWalletToken(tokens: readonly SwapToken[], current: SwapToken): SwapToken {
  const targetMint = mintOf(current);
  const matched = tokens.find((token) => mintOf(token) === targetMint || token.id === current.id);

  if (matched === undefined) {
    return current;
  }

  const preserveDisplay = matched.name.startsWith('Token ') && !current.name.startsWith('Token ');

  return {
    ...matched,
    name: preserveDisplay ? current.name : matched.name,
    ticker: preserveDisplay ? current.ticker : matched.ticker,
    icon: matched.icon === GENERIC_TOKEN_ICON ? current.icon : matched.icon,
    priceUsd: matched.priceUsd > 0 ? matched.priceUsd : current.priceUsd,
    decimals: matched.decimals ?? current.decimals,
  };
}

export function useSwapScreen(initialInput?: SwapInitialParams) {
  const { showSuccess, showError, showWarning } = useNotification();
  const { tokens, refresh: refreshTokens } = useWalletTokens();

  const normalizedParams: SwapInitialParams = useMemo(
    () => initialInput ?? {},
    [initialInput],
  );

  const solFallback = useMemo(
    () =>
      tokens.find((token) => mintOf(token) === NATIVE_SOL_MINT || token.id === 'sol') ??
      MOCK_SWAP_TOKENS[1] ??
      MOCK_SWAP_TOKENS[0]!,
    [tokens],
  );

  const usdcFallback = useMemo(
    () =>
      tokens.find((token) => token.mint === USDC_MINT || token.id === 'usdc') ??
      MOCK_SWAP_TOKENS[2] ??
      MOCK_SWAP_TOKENS[1]!,
    [tokens],
  );

  const { defaultInput, defaultOutput } = useMemo(
    () =>
      resolveInitialSwapPair(normalizedParams, {
        tokens,
        solFallback,
        usdcFallback,
        genericIcon: GENERIC_TOKEN_ICON,
        getKnownToken: (mint) => {
          const meta = metadataByMint(mint);

          return meta === null
            ? null
            : {
                id: meta.id,
                name: meta.name,
                ticker: meta.ticker,
                icon: meta.icon,
                priceUsd: meta.priceUsd,
                balance: 0,
                mint: meta.mint ?? mint,
                decimals: meta.decimals,
              };
        },
        getCachedDetails: (mint) => tokenRepository.getCachedTokenDetails(mint, '24H'),
        getCachedDecimals: (mint) => mintDecimalsCache.get(mint),
      }),
    [normalizedParams, solFallback, tokens, usdcFallback],
  );

  const [inputToken, setInputToken] = useState<SwapToken>(defaultInput);
  const [outputToken, setOutputToken] = useState<SwapToken>(defaultOutput);

  const [inputAmount, setInputAmountState] = useState<string>(() =>
    normalizedParams.initialAmount
      ? sanitizeDecimalInput(normalizedParams.initialAmount, defaultInput.decimals ?? 9)
      : '',
  );

  const [isSwapping, setIsSwapping] = useState<boolean>(false);
  const [isQuoting, setIsQuoting] = useState<boolean>(false);
  const [quote, setQuote] = useState<SwapQuoteResponse | null>(null);
  const [pickerTarget, setPickerTarget] = useState<'input' | 'output' | null>(null);
  const initializedKeyRef = useRef<string | null>(null);

  const routeSelectionKey = `${normalizedParams.inputMint ?? normalizedParams.inputToken ?? ''}|${normalizedParams.outputMint ?? normalizedParams.outputToken ?? normalizedParams.outputSymbol ?? ''}`;

  const setInputAmount = useCallback(
    (nextAmount: string) => {
      setInputAmountState(sanitizeDecimalInput(nextAmount, inputToken.decimals ?? 9));
    },
    [inputToken.decimals],
  );

  // Apply initial/navigated route tokens once per route target, and continuously sync live prices & balances afterward.
  useEffect(() => {
    if (tokens.length === 0) {
      return;
    }

    if (initializedKeyRef.current !== routeSelectionKey) {
      initializedKeyRef.current = routeSelectionKey;
      setInputToken(defaultInput);
      setOutputToken(defaultOutput);

      if (normalizedParams.initialAmount) {
        setInputAmountState(
          sanitizeDecimalInput(normalizedParams.initialAmount, defaultInput.decimals ?? 9),
        );
      }

      return;
    }

    setInputToken((prev) => mergeWithWalletToken(tokens, prev));
    setOutputToken((prev) => mergeWithWalletToken(tokens, prev));
  }, [tokens, defaultInput, defaultOutput, normalizedParams.initialAmount, routeSelectionKey]);

  // Resolve exact on-chain SPL decimals for any external/Discover token not in wallet metadata.
  useEffect(() => {
    let cancelled = false;

    const resolveMissingDecimals = async (
      target: SwapToken,
      apply: (decimals: number) => void,
    ) => {
      if (target.decimals !== undefined) {
        return;
      }

      const mint = mintOf(target);

      if (!isValidSolanaMint(mint)) {
        return;
      }

      const cached = mintDecimalsCache.get(mint);

      if (cached !== undefined) {
        apply(cached);

        return;
      }

      try {
        const fetched = await rpcClient.getTokenDecimals(mint);

        if (fetched !== null) {
          mintDecimalsCache.set(mint, fetched);

          if (!cancelled) {
            apply(fetched);
          }
        }
      } catch (cause) {
        console.warn(`[useSwapScreen] Failed to fetch decimals for ${mint}:`, cause);
      }
    };

    void resolveMissingDecimals(inputToken, (decimals) => {
      setInputToken((prev) => (mintOf(prev) === mintOf(inputToken) ? { ...prev, decimals } : prev));
    });

    void resolveMissingDecimals(outputToken, (decimals) => {
      setOutputToken((prev) =>
        mintOf(prev) === mintOf(outputToken) ? { ...prev, decimals } : prev,
      );
    });

    return () => {
      cancelled = true;
    };
  }, [inputToken, outputToken]);

  const availableTokens = useMemo(() => {
    const merged = [...tokens];
    const seen = new Set(tokens.map((t) => mintOf(t)));

    for (const candidate of [outputToken, inputToken]) {
      const candidateMint = mintOf(candidate);

      if (!seen.has(candidateMint)) {
        seen.add(candidateMint);
        merged.push(candidate);
      }
    }

    return merged;
  }, [inputToken, outputToken, tokens]);

  const parsedInput = useMemo(() => {
    const val = parseFloat(inputAmount);

    return Number.isNaN(val) || val < 0 ? 0 : val;
  }, [inputAmount]);

  const inputMint = mintOf(inputToken);
  const outputMint = mintOf(outputToken);

  const amountBaseUnits = useMemo(
    () =>
      inputToken.decimals === undefined
        ? null
        : humanAmountToBaseUnits(inputAmount, inputToken.decimals),
    [inputAmount, inputToken.decimals],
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
    if (activeQuote === null || outputToken.decimals === undefined) {
      return null;
    }

    return baseUnitsToHumanAmount(activeQuote.quoteResponse.outAmount, outputToken.decimals);
  }, [activeQuote, outputToken.decimals]);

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

  const inputFeeReserve = isNativeSolAsset(inputToken) ? SWAP_SOL_FEE_RESERVE : 0;

  const halfPresetAmount = useMemo(
    () =>
      computeQuickFillAmount({
        balance: inputToken.balance,
        fraction: 0.5,
        decimals: inputToken.decimals ?? 9,
        feeReserve: inputFeeReserve,
      }),
    [inputFeeReserve, inputToken.balance, inputToken.decimals],
  );

  const maxPresetAmount = useMemo(
    () =>
      computeQuickFillAmount({
        balance: inputToken.balance,
        fraction: 1,
        decimals: inputToken.decimals ?? 9,
        feeReserve: inputFeeReserve,
      }),
    [inputFeeReserve, inputToken.balance, inputToken.decimals],
  );

  const activePreset: AmountQuickPreset = useMemo(() => {
    if (inputAmount.length === 0 || parsedInput <= 0) {
      return null;
    }

    if (maxPresetAmount !== '0' && inputAmount === maxPresetAmount) {
      return 'max';
    }

    if (halfPresetAmount !== '0' && inputAmount === halfPresetAmount) {
      return 'half';
    }

    return null;
  }, [halfPresetAmount, inputAmount, maxPresetAmount, parsedInput]);

  const applyHalf = useCallback(() => {
    if (inputToken.balance <= 0) {
      return;
    }

    if (inputFeeReserve > 0 && inputToken.balance <= inputFeeReserve) {
      showWarning(
        'Network Fee Reserve',
        `Keep at least ${SWAP_SOL_FEE_RESERVE} SOL for Solana transaction fees & account rent.`,
      );

      return;
    }

    setInputAmountState(halfPresetAmount === '0' ? '' : halfPresetAmount);
  }, [halfPresetAmount, inputFeeReserve, inputToken.balance, showWarning]);

  const applyMax = useCallback(() => {
    if (inputToken.balance <= 0) {
      return;
    }

    if (inputFeeReserve > 0 && inputToken.balance <= inputFeeReserve) {
      showWarning(
        'Network Fee Reserve',
        `Keep at least ${SWAP_SOL_FEE_RESERVE} SOL for Solana transaction fees & account rent.`,
      );

      return;
    }

    setInputAmountState(maxPresetAmount === '0' ? '' : maxPresetAmount);
  }, [inputFeeReserve, inputToken.balance, maxPresetAmount, showWarning]);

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
        outputToken.decimals ?? 6,
      );

      showSuccess(
        'Swap Confirmed',
        `Swapped ${inputAmount} ${inputToken.ticker} → ~${formatSwapAmount(receivedHuman)} ${outputToken.ticker}\n${signature.slice(0, 8)}…`,
      );
      setInputAmountState('');
      setQuote(null);
      void refreshTokens();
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
    outputToken.decimals,
    outputMint,
    outputToken.ticker,
    parsedInput,
    refreshTokens,
    showError,
    showSuccess,
  ]);

  return {
    availableTokens,
    inputToken,
    outputToken,
    inputAmount,
    setInputAmount,
    outputAmount,
    inputDollarAmount,
    outputDollarAmount,
    activePreset,
    applyHalf,
    applyMax,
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
