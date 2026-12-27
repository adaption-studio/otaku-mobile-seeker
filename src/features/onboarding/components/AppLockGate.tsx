import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View, type AppStateStatus } from 'react-native';

import { palette } from '@/design/foundations/colors';
import { ScreenSecurityService } from '@/services/security/screenSecurity';
import {
  isSystemPromptLockGraceActive,
  subscribeSystemPromptLockGraceExpired,
} from '@/services/security/systemPromptLockGrace';
import { vaultService } from '@/services/vault';
import { onboardingRepository } from '../data/onboardingRepository';
import { UnlockScreen } from '../screens/UnlockScreen';

function resolveAppStateStatus(raw: string | null | undefined): AppStateStatus {
  if (
    raw === 'active' ||
    raw === 'background' ||
    raw === 'inactive' ||
    raw === 'extension'
  ) {
    return raw;
  }

  return 'unknown';
}

/**
 * Locks the app & scrubs the in-memory vault (`vaultService.lock()`) on launch
 * and immediately whenever `AppState` leaves `'active'`, while enforcing an
 * opaque privacy shield so sensitive wallet state never leaks into Android
 * Recents thumbnails. `FLAG_SECURE` screenshot blocking is scoped exclusively
 * to secret-key screens.
 */
export function AppLockGate({
  children,
  onReady,
  onUnlocked,
}: {
  children: ReactNode;
  onReady?: () => void;
  onUnlocked?: () => void;
}) {
  const [locked, setLocked] = useState(() => onboardingRepository.isLockEnabled());

  const [hasUnlockedOnce, setHasUnlockedOnce] = useState(
    () => !onboardingRepository.isLockEnabled()
  );

  const [isPrivacyShieldVisible, setIsPrivacyShieldVisible] = useState(false);

  const appState = useRef<AppStateStatus>(resolveAppStateStatus(AppState.currentState));

  useEffect(() => {
    ScreenSecurityService.sync();
  }, []);

  useEffect(() => {
    if (locked) {
      vaultService.lock();
    }
  }, [locked]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      const wasActive = appState.current === 'active';
      appState.current = next;

      if (next !== 'active') {
        setIsPrivacyShieldVisible(true);

        if (
          wasActive &&
          onboardingRepository.isLockEnabled() &&
          !isSystemPromptLockGraceActive()
        ) {
          vaultService.lock();
          setLocked(true);
        }

        return;
      }

      setIsPrivacyShieldVisible(false);
    });

    const unsubGraceExpiry = subscribeSystemPromptLockGraceExpired(() => {
      if (appState.current !== 'active' && onboardingRepository.isLockEnabled()) {
        vaultService.lock();
        setLocked(true);
      }
    });

    return () => {
      subscription.remove();
      unsubGraceExpiry();
    };
  }, []);

  const handleUnlocked = () => {
    setLocked(false);
    setHasUnlockedOnce(true);
    onUnlocked?.();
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
      {isPrivacyShieldVisible && !locked ? <View style={styles.privacyShield} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  privacyShield: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 3000,
    backgroundColor: palette.ink,
  },
});
