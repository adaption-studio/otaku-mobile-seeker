import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { onboardingRepository } from '../data/onboardingRepository';
import { UnlockScreen } from '../screens/UnlockScreen';

/**
 * Locks the app on launch and when it returns from the background (if the user
 * enabled the lock). Renders the unlock screen above the app until authenticated.
 */
export function AppLockGate({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState(() => onboardingRepository.isLockEnabled());
  const appState = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (
        appState.current === 'active' &&
        next !== 'active' &&
        onboardingRepository.isLockEnabled()
      ) {
        setLocked(true);
      }

      appState.current = next;
    });

    return () => subscription.remove();
  }, []);

  return (
    <>
      {children}
      {locked ? <UnlockScreen onUnlocked={() => setLocked(false)} /> : null}
    </>
  );
}
