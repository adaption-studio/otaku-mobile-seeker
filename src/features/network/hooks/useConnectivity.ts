import { useCallback, useEffect, useState } from 'react';

import { connectivityAdapter } from '@/services/network/connectivityAdapter';

export interface UseConnectivityReturn {
  isOnline: boolean;
  isOffline: boolean;
  checkConnectivity: () => Promise<boolean>;
}

/**
 * React hook for reactive network connectivity status.
 *
 * Automatically subscribes to connectivity changes via NetInfo and provides
 * an imperative `checkConnectivity` method for retry flows.
 */
export function useConnectivity(): UseConnectivityReturn {
  const [isOnline, setIsOnline] = useState<boolean>(() => connectivityAdapter.isOnline());

  useEffect(() => {
    // Initial fetch to sync state
    connectivityAdapter.checkConnectivity().then((online) => {
      setIsOnline(online);
    }).catch((err: Error) => {
      console.warn('[useConnectivity] Initial check failed:', err);
    });

    const unsubscribe = connectivityAdapter.subscribe((online) => {
      setIsOnline(online);
    });

    return unsubscribe;
  }, []);

  const checkConnectivity = useCallback(async () => {
    const online = await connectivityAdapter.checkConnectivity();
    setIsOnline(online);

    return online;
  }, []);

  return {
    isOnline,
    isOffline: !isOnline,
    checkConnectivity,
  };
}
