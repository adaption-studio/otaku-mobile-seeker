import { useCallback, useEffect, useState } from 'react';

import { sessionStore, type SessionTokens } from '@/services/auth/sessionStore';

import { authRepository, type EstablishSessionResult } from '../data/authRepository';

export type UseSessionReturn = {
  session: SessionTokens | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  /** True once the persisted session has been loaded from secure storage. */
  isReady: boolean;
  signIn: (options?: { isNewUser?: boolean }) => Promise<EstablishSessionResult>;
  signOut: () => Promise<void>;
};

/**
 * Reactive wallet-session state. Restores any persisted session on mount and
 * re-renders when tokens rotate or the session is cleared.
 */
export function useSession(): UseSessionReturn {
  const [session, setSession] = useState<SessionTokens | null>(() => sessionStore.getSession());
  const [isReady, setIsReady] = useState(() => sessionStore.getSession() !== null);

  useEffect(() => {
    let isMounted = true;

    sessionStore
      .ensureLoaded()
      .then(() => {
        if (isMounted) {
          setSession(sessionStore.getSession());
          setIsReady(true);
        }
      })
      .catch((cause: unknown) => {
        console.error('[useSession] Failed to restore session:', cause);

        if (isMounted) {
          setIsReady(true);
        }
      });

    const unsubscribe = sessionStore.subscribe((next) => {
      setSession(next);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback((options?: { isNewUser?: boolean }) => authRepository.establishSession(options), []);

  const signOut = useCallback(() => authRepository.signOut(), []);

  return {
    session,
    accessToken: session?.accessToken ?? null,
    isAuthenticated: session !== null,
    isReady,
    signIn,
    signOut,
  };
}
