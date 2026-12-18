import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { MOCK_SWAP_TOKENS } from '@/features/swap/data/mockSwapTokens';
import { formatDollarAmount, sanitizeDecimalInput } from '@/features/swap/domain/swapHelpers';
import type { SwapToken } from '@/features/swap/domain/swapTypes';
import { useNotification } from '@/shared/providers/NotificationProvider';
import { resolveSolanaDomain } from '@/services/solana/resolveDomain';
import { sendRepository } from '../data/sendRepository';
import type { TransactionPreview } from '@/services/solana/simulation';
import { formatShortAddress, isValidSolanaAddress, resolveSendAsset } from '../domain/sendHelpers';
import type { SendAsset } from '../domain/sendTypes';

function describePreview(preview: TransactionPreview, ticker: string): string {
  const lines: string[] = [];

  if (!preview.success) {
    lines.push(`Simulation failed: ${preview.error ?? 'unknown error'}`);
  } else {
    lines.push(`Estimated fee: ~${preview.estimatedFeeSol.toFixed(6)} SOL`);
  }

  for (const delta of preview.tokenDeltas) {
    const sign = delta.direction === 'sent' ? '-' : '+';

    lines.push(`${sign}${delta.amount} ${delta.mint.slice(0, 4)}…${delta.mint.slice(-4)}`);
  }

  return `You are sending ${ticker}.\n\n${lines.join('\n')}`;
}

export function useSendScreen(
  initialTokenTicker?: string,
  availableTokens: SwapToken[] = MOCK_SWAP_TOKENS,
  initialRecipient?: string,
) {
  const { showSuccess, showError, showWarning } = useNotification();

  const defaultToken = useMemo(() => {
    if (initialTokenTicker) {
      const found = availableTokens.find(
        (t) =>
          t.ticker.toLowerCase() === initialTokenTicker.toLowerCase() ||
          t.id.toLowerCase() === initialTokenTicker.toLowerCase(),
      );

      if (found) return found;
    }

    return availableTokens.find((t) => t.id === 'sol') ?? availableTokens[0] ?? MOCK_SWAP_TOKENS[1]!;
  }, [initialTokenTicker, availableTokens]);

  const [token, setTokenState] = useState<SwapToken>(defaultToken);
  const [amount, setAmountState] = useState<string>('');

  const setAmount = useCallback(
    (nextAmount: string) => {
      setAmountState(sanitizeDecimalInput(nextAmount, token.decimals ?? 9));
    },
    [token.decimals],
  );

  const setToken = useCallback((nextToken: SwapToken) => {
    setTokenState(nextToken);
    setAmountState((prev) => sanitizeDecimalInput(prev, nextToken.decimals ?? 9));
  }, []);

  const [recipient, setRecipient] = useState<string>(initialRecipient?.trim() ?? '');

  useEffect(() => {
    const clean = initialRecipient?.trim();

    if (clean !== undefined && clean.length > 0) {
      setRecipient(clean);
    }
  }, [initialRecipient]);
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
  const initializedRef = useRef(false);

  // Once live tokens load, replace the placeholder default exactly once.
  useEffect(() => {
    if (initializedRef.current || availableTokens.length === 0) {
      return;
    }

    initializedRef.current = true;
    setToken(defaultToken);
  }, [availableTokens, defaultToken]);

  const parsedAmount = useMemo(() => {
    const val = parseFloat(amount);

    return Number.isNaN(val) || val < 0 ? 0 : val;
  }, [amount]);

  const dollarAmount = useMemo(() => {
    if (parsedAmount <= 0) return '$0.00';

    return formatDollarAmount(parsedAmount * token.priceUsd);
  }, [parsedAmount, token.priceUsd]);

  const togglePrivate = useCallback(() => {
    setIsPrivate((prev) => !prev);

    if (!isPrivate) {
      showWarning('Private Send', 'Confidential transfer mode enabled (beta)');
    }
  }, [isPrivate, showWarning]);

  const executeSend = useCallback(async () => {
    if (parsedAmount <= 0) {
      showError('Validation Error', 'Please enter an amount to send');

      return;
    }

    if (parsedAmount > token.balance) {
      showError('Insufficient Balance', `Available balance: ${token.balance} ${token.ticker}`);

      return;
    }

    const toAddress = recipient.trim();

    if (!toAddress) {
      showError('Validation Error', 'Please enter a recipient address');

      return;
    }

    if (!isValidSolanaAddress(toAddress)) {
      showError('Invalid Address', 'Please provide a valid Solana address or .sol domain');

      return;
    }

    const asset: SendAsset | null =
      token.id === 'sol'
        ? { kind: 'sol' }
        : token.mint !== undefined
          ? { kind: 'spl', mint: token.mint, decimals: token.decimals ?? 0 }
          : resolveSendAsset(token.id);

    if (asset === null) {
      showError('Unsupported Token', `${token.ticker} cannot be sent yet`);

      return;
    }

    setIsSending(true);

    try {
      let resolvedRecipient = toAddress;

      if (toAddress.endsWith('.sol')) {
        const resolved = await resolveSolanaDomain(toAddress);

        if (resolved === null) {
          showError('Domain Not Found', `Could not resolve ${toAddress}`);

          return;
        }

        resolvedRecipient = resolved;
      }

      const prepared = await sendRepository.prepare({ to: resolvedRecipient, amount: parsedAmount, asset });

      const approved = await new Promise<boolean>((resolve) => {
        Alert.alert('Confirm Send', describePreview(prepared.preview, token.ticker), [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Send', onPress: () => resolve(true) },
        ]);
      });

      if (!approved) {
        return;
      }

      const result = await sendRepository.submit(prepared);

      showSuccess(
        result.confirmed ? 'Transaction Confirmed' : 'Transaction Sent',
        `Sent ${amount} ${token.ticker} · ${formatShortAddress(result.signature)}`,
      );
      setAmountState('');
      setRecipient('');
    } catch (err) {
      console.error('[useSendScreen] Send transaction error:', err instanceof Error ? err.message : String(err));
      showError('Send Failed', err instanceof Error ? err.message : 'Transaction could not be submitted');
    } finally {
      setIsSending(false);
    }
  }, [parsedAmount, token.balance, token.ticker, token.id, token.mint, token.decimals, recipient, amount, showError, showSuccess]);

  return {
    token,
    setToken,
    amount,
    setAmount,
    recipient,
    setRecipient,
    isPrivate,
    togglePrivate,
    dollarAmount,
    isSending,
    executeSend,
    isPickerOpen,
    openPicker: () => setIsPickerOpen(true),
    closePicker: () => setIsPickerOpen(false),
  };
}
