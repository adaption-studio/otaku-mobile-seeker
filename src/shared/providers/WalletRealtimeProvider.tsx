import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useSession } from '@/features/auth';
import { walletRealtimeClient, type WalletRealtimeEvent } from '@/services/realtime/walletRealtimeClient';

type WalletRealtimeContextValue = {
  isConnected: boolean;
  lastEvent: WalletRealtimeEvent | null;
};

const WalletRealtimeContext = createContext<WalletRealtimeContextValue | null>(null);

/**
 * Connects the wallet realtime WebSocket while a session is active and exposes
 * the latest wallet event app-wide. Replaces periodic portfolio polling.
 */
export function WalletRealtimeProvider({ children }: { children: ReactNode }) {
  const { accessToken } = useSession();
  const [isConnected, setIsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<WalletRealtimeEvent | null>(null);

  useEffect(() => {
    if (accessToken === null) {
      walletRealtimeClient.disconnect();
      setIsConnected(false);

      return;
    }

    walletRealtimeClient.connect(accessToken);

    const unsubscribeEvents = walletRealtimeClient.subscribe((event) => {
      setLastEvent(event);
    });

    const unsubscribeStatus = walletRealtimeClient.subscribeStatus(setIsConnected);

    return () => {
      unsubscribeEvents();
      unsubscribeStatus();
    };
  }, [accessToken]);

  const value = useMemo<WalletRealtimeContextValue>(
    () => ({ isConnected, lastEvent }),
    [isConnected, lastEvent],
  );

  return <WalletRealtimeContext.Provider value={value}>{children}</WalletRealtimeContext.Provider>;
}

export function useWalletRealtime(): WalletRealtimeContextValue {
  const context = useContext(WalletRealtimeContext);

  if (context === null) {
    throw new Error('useWalletRealtime must be used within WalletRealtimeProvider');
  }

  return context;
}
