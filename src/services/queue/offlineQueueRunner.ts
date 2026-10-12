import { connectivityAdapter } from '@/services/network/connectivityAdapter';

import { requestQueue } from './requestQueue';

/**
 * Connectivity-driven replay for the offline request queue.
 *
 * Starts a subscription that flushes pending mutations whenever the device
 * regains internet access, and attempts an immediate flush on start (covering
 * requests queued in a previous session). Returns a stop function for teardown.
 */
export function startOfflineQueueRunner(): () => void {
  const unsubscribe = connectivityAdapter.subscribe((isOnline) => {
    if (isOnline) {
      requestQueue.processPendingRequests().catch((cause: unknown) => {
        console.warn('[OfflineQueueRunner] Flush failed:', cause);
      });
    }
  });

  requestQueue.processPendingRequests().catch((cause: unknown) => {
    console.warn('[OfflineQueueRunner] Initial flush failed:', cause);
  });

  return unsubscribe;
}
