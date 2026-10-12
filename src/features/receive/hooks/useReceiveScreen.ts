import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useActiveWalletAddress } from '@/services/wallet/walletAccountService';

export interface UseReceiveScreenResult {
  walletAddress: string | null;
  isCopied: boolean;
  copyAddress: () => Promise<void>;
}

export function useReceiveScreen(customWalletAddress?: string): UseReceiveScreenResult {
  const params = useLocalSearchParams<{ walletAddress?: string }>();
  const activeAddress = useActiveWalletAddress();
  const [isCopied, setIsCopied] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const walletAddress =
    customWalletAddress || params.walletAddress || activeAddress || null;

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const copyAddress = useCallback(async () => {
    if (!walletAddress) {
      console.error('[useReceiveScreen] Cannot copy: No active wallet address available');
      throw new Error('[useReceiveScreen] Cannot copy: No active Solana wallet address found.');
    }

    try {
      await Clipboard.setStringAsync(walletAddress);
      setIsCopied(true);

      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }

      resetTimerRef.current = setTimeout(() => {
        setIsCopied(false);
      }, 2000);
    } catch (err: unknown) {
      console.error('[useReceiveScreen] Failed to copy wallet address:', err);
      throw new Error(
        `[useReceiveScreen] Clipboard write failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }, [walletAddress]);

  return {
    walletAddress,
    isCopied,
    copyAddress,
  };
}
