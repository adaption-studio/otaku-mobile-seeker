import { nativeVaultSecurity } from './nativeVaultSecurity';

let nextLockToken = 1;

const activeLocks = new Set<number>();

function shouldEnforceSecureWindow(): boolean {
  return activeLocks.size > 0;
}

function syncWindowSecurity(): void {
  if (!nativeVaultSecurity.isAvailable()) {
    return;
  }

  const secure = shouldEnforceSecureWindow();
  void nativeVaultSecurity.setWindowSecure(secure);
}

/**
 * Reference-counted controller for Android `FLAG_SECURE` and Android 13+
 * Recents screenshot blanking.
 *
 * Policy: Screenshots are permitted across the app EXCEPT while a private key
 * or recovery phrase screen holds an active lock token (acquired on mount and
 * released cleanly on unmount).
 */
export const ScreenSecurityService = {
  acquire(): () => void {
    const token = nextLockToken;
    nextLockToken += 1;
    activeLocks.add(token);
    syncWindowSecurity();

    let released = false;

    return () => {
      if (released) {
        return;
      }

      released = true;
      activeLocks.delete(token);
      syncWindowSecurity();
    };
  },

  sync(): void {
    syncWindowSecurity();
  },

  isSecureRequired(): boolean {
    return shouldEnforceSecureWindow();
  },

  getActiveLockCount(): number {
    return activeLocks.size;
  },
};
