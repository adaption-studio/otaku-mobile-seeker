import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

// Default Seeker wallet address matching app repository mock
const DEFAULT_WALLET_ADDRESS = '7xKXtg2CW87d9aLk4fNm45Xp9Zg8hR3t4b9qSeeker';

interface UseReceiveScreenResult {
  walletAddress: string;
  isCopied: boolean;
  copyAddress: () => Promise<void>;
}

export function useReceiveScreen(customWalletAddress?: string): UseReceiveScreenResult {
  const params = useLocalSearchParams<{ walletAddress?: string }>();
  const [isCopied, setIsCopied] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const walletAddress =
    customWalletAddress || params.walletAddress || DEFAULT_WALLET_ADDRESS;

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const copyAddress = useCallback(async () => {
    if (!walletAddress) return;

    try {
      await Clipboard.setStringAsync(walletAddress);
      setIsCopied(true);

      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }

      resetTimerRef.current = setTimeout(() => {
        setIsCopied(false);
      }, 2000);
    } catch {
      // Graceful fallback
    }
  }, [walletAddress]);

  return {
    walletAddress,
    isCopied,
    copyAddress,
  };
}
