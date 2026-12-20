import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { memo, useEffect, useRef } from 'react';

import { dappPermissionsService } from '@/services/dapp';
import { mwaService } from '@/services/mwa';
import { vaultService } from '@/services/vault';
import { extractWalletConnectUri, walletConnectService } from '@/services/walletconnect';
import { dappRequestStore } from '@/shared/dapp/dappRequestStore';
import { useNotification } from '@/shared/providers/NotificationProvider';

export const WalletConnectCoordinator = memo(function WalletConnectCoordinator({
  isOnboarded,
}: {
  isOnboarded: boolean;
}) {
  const { showError } = useNotification();
  const initialUrlHandledRef = useRef(false);

  // Surface every WalletConnect, MWA 2.0, or SIWS security block or protocol error as a user-facing toast.
  useEffect(() => {
    const unsubWc = walletConnectService.subscribeErrors((title, message) => {
      showError(title, message);
    });

    const unsubMwa = mwaService.subscribeErrors((title, message) => {
      showError(title, message);
    });

    return () => {
      unsubWc();
      unsubMwa();
    };
  }, [showError]);

  // Attach native Solana Mobile Wallet Adapter 2.0 (`solana-wallet://`) listener immediately
  // so cold-start local WebSocket requests from Chrome / Privy / Dynamic / native dApps drain without delay.
  useEffect(() => {
    if (!isOnboarded || !mwaService.isAvailable()) {
      return;
    }

    const startMwa = async () => {
      try {
        await mwaService.init();
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Failed to initialize Mobile Wallet Adapter.';

        console.error('[WalletConnectCoordinator] MWA init failed:', message);
        showError('Mobile Wallet Adapter Error', message);
      }
    };

    void startMwa();
  }, [isOnboarded, showError]);

  // Defer WalletConnect relay initialization until after first screen interactions settle.
  useEffect(() => {
    if (!isOnboarded || !walletConnectService.isConfigured()) {
      return undefined;
    }

    const runInit = async () => {
      try {
        await walletConnectService.init();
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to start WalletConnect relay.';
        console.error('[WalletConnectCoordinator] Deferred init failed:', message);
        showError('WalletConnect Error', message);
      }
    };

    // Defer WalletConnect relay initialization until the JS event loop is idle after first paint.
    if (typeof globalThis.requestIdleCallback === 'function') {
      const idleId = globalThis.requestIdleCallback(() => {
        void runInit();
      });

      return () => {
        if (typeof globalThis.cancelIdleCallback === 'function') {
          globalThis.cancelIdleCallback(idleId);
        }
      };
    }

    const timerId = setTimeout(() => {
      void runInit();
    }, 50);

    return () => {
      clearTimeout(timerId);
    };
  }, [isOnboarded, showError]);

  // Flush queued cold-start WalletConnect pairings/requests on vault unlock,
  // and reject any dangling unapproved modal prompts if the wallet locks.
  useEffect(() => {
    return vaultService.subscribeLockState((isLocked) => {
      if (isLocked) {
        dappRequestStore.rejectAllPending('Wallet was locked before approval.');

        return;
      }

      void walletConnectService.notifyVaultUnlocked();
      void mwaService.notifyVaultUnlocked();

      const loadPermissions = async () => {
        try {
          await dappPermissionsService.ensureLoaded();
        } catch (err: unknown) {
          console.error('[WalletConnectCoordinator] Failed loading sealed dApp permissions:', err);
        }
      };

      void loadPermissions();
    });
  }, []);

  // Route inbound external WalletConnect v2 & Solana MWA 2.0 requests to ConnectWalletModal / SignRequestModal.
  useEffect(() => {
    return dappRequestStore.subscribeInboundRequests((request) => {
      if (request.transport !== 'walletconnect' && request.transport !== 'mwa') {
        return;
      }

      if (request.method === 'connect') {
        // SAFETY: Dynamic Expo Router path for dApp connection modal.
        router.push({
          pathname: '/dapp/connect' as never,
          params: {
            domain: request.origin,
            requestId: String(request.id),
            url: request.originUrl ?? '',
          },
        });

        return;
      }

      // SAFETY: Dynamic Expo Router path for dApp SIWS & transaction signature modal.
      router.push({
        pathname: '/dapp/sign' as never,
        params: {
          domain: request.origin,
          requestId: String(request.id),
          method: request.method,
          payload: JSON.stringify(request.params),
        },
      });
    });
  }, []);

  // Intercept `wc:` and `otakufinance://wc?uri=...` deep links.
  useEffect(() => {
    if (!isOnboarded) {
      return undefined;
    }

    const handleIncomingUrl = async (rawUrl: string) => {
      if (extractWalletConnectUri(rawUrl) === null) {
        return;
      }

      try {
        const outcome = await walletConnectService.pairFromUrlOrUri(rawUrl, 'deeplink');

        if (!outcome.paired && outcome.reason) {
          showError('WalletConnect', outcome.reason);
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to pair WalletConnect URI.';
        console.error('[WalletConnectCoordinator] Deep-link pairing failed:', message);
        showError('WalletConnect Error', message);
      }
    };

    if (!initialUrlHandledRef.current) {
      initialUrlHandledRef.current = true;

      const checkInitialLink = async () => {
        try {
          const initialUrl = await Linking.getInitialURL();

          if (initialUrl) {
            await handleIncomingUrl(initialUrl);
          }
        } catch (err: unknown) {
          console.error('[WalletConnectCoordinator] Failed to read initial deep link:', err);
        }
      };

      void checkInitialLink();
    }

    const sub = Linking.addEventListener('url', (event) => {
      void handleIncomingUrl(event.url);
    });

    return () => {
      sub.remove();
    };
  }, [isOnboarded, showError]);

  return null;
});
