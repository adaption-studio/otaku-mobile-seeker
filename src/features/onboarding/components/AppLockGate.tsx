import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View, type AppStateStatus } from 'react-native';

import { onboardingRepository } from '../data/onboardingRepository';
import { UnlockScreen } from '../screens/UnlockScreen';

/**
 * Locks the app on launch and when it returns from the background (if the user
 * enabled the lock). Renders the unlock screen above the app until authenticated.
 */
export function AppLockGate({ children, onReady }: { children: ReactNode; onReady?: () => void }) {
  const [locked, setLocked] = useState(() => onboardingRepository.isLockEnabled());

  const [hasUnlockedOnce, setHasUnlockedOnce] = useState(
    () => !onboardingRepository.isLockEnabled()
  );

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

  const handleUnlocked = () => {
    setLocked(false);
    setHasUnlockedOnce(true);
  };

  if (locked && !hasUnlockedOnce) {
    // Cold start: do not mount heavy navigation tree until unlocked.
    // Enables immediate (<50ms) rendering of UnlockScreen with zero blank screen.
    return (
      <View style={styles.container} onLayout={onReady}>
        <UnlockScreen onUnlocked={handleUnlocked} />
      </View>
    );
  }

  return (
    <View style={styles.container} onLayout={onReady}>
      {children}
      {locked ? <UnlockScreen onUnlocked={handleUnlocked} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

