import { useCallback, useMemo, useState } from 'react';

import { MOCK_SWAP_TOKENS } from '@/features/swap/data/mockSwapTokens';
import { formatDollarAmount } from '@/features/swap/domain/swapHelpers';
import type { SwapToken } from '@/features/swap/domain/swapTypes';
import { useNotification } from '@/shared/providers/NotificationProvider';
import { formatShortAddress, isValidSolanaAddress } from '../domain/sendHelpers';

export function useSendScreen(initialTokenTicker?: string) {
  const { showSuccess, showError, showWarning } = useNotification();

  const defaultToken = useMemo(() => {
    if (initialTokenTicker) {
      const found = MOCK_SWAP_TOKENS.find(
        (t) =>
          t.ticker.toLowerCase() === initialTokenTicker.toLowerCase() ||
          t.id.toLowerCase() === initialTokenTicker.toLowerCase(),
      );

      if (found) return found;
    }

    return MOCK_SWAP_TOKENS[1]!; // Solana
  }, [initialTokenTicker]);

  const [token, setToken] = useState<SwapToken>(defaultToken);
  const [amount, setAmount] = useState<string>('');
  const [recipient, setRecipient] = useState<string>('');
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);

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
      showError(
        'Insufficient Balance',
        `Available balance: ${token.balance} ${token.ticker}`,
      );

      return;
    }

    if (!recipient.trim()) {
      showError('Validation Error', 'Please enter a recipient address');

      return;
    }

    if (!isValidSolanaAddress(recipient)) {
      showError('Invalid Address', 'Please provide a valid Solana address or .sol domain');

      return;
    }

    setIsSending(true);

    try {
      await new Promise((r) => setTimeout(r, 1200));
      showSuccess(
        'Transaction Sent',
        `Sent ${amount} ${token.ticker} to ${formatShortAddress(recipient)}`,
      );
      setAmount('');
      setRecipient('');
    } catch {
      showError('Send Failed', 'Transaction could not be submitted');
    } finally {
      setIsSending(false);
    }
  }, [
    parsedAmount,
    token.balance,
    token.ticker,
    recipient,
    amount,
    showError,
    showSuccess,
  ]);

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
