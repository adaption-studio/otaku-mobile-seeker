import { StorageKeys, type StorageKey } from '@/services/storage/keys';
import { nativeVaultSecurity } from './nativeVaultSecurity';

type NonSecretStorageModule = {
  nonSecretStorage: {
    getBoolean(key: StorageKey): boolean | undefined;
  };
};

let nextLockToken = 1;

const activeLocks = new Set<number>();

let screenCapturePolicyReader: (() => boolean) | null = null;

function readScreenCaptureAllowed(): boolean {
  if (screenCapturePolicyReader !== null) {
    return screenCapturePolicyReader();
  }

  // SAFETY: Lazy module access prevents eager `react-native-mmkv` initialization when
  // `ScreenSecurityService` is unit-tested in Bun without module mocking.
  const storageMod = require('@/services/storage/nonSecretStorage') as NonSecretStorageModule;

  return storageMod.nonSecretStorage.getBoolean(StorageKeys.onboardingScreenCaptureEnabled) ?? false;
}

function shouldEnforceSecureWindow(): boolean {
  const screenCaptureAllowed = readScreenCaptureAllowed();

  return activeLocks.size > 0 || !screenCaptureAllowed;
}

function syncWindowSecurity(): void {
  if (!nativeVaultSecurity.isAvailable()) {
    return;
  }

  const secure = shouldEnforceSecureWindow();
  void nativeVaultSecurity.setWindowSecure(secure);
}

/**
 * Dependency-injection hook for unit tests without module mocking.
 */
export function setScreenCapturePolicyReaderForTests(reader: (() => boolean) | null): void {
  screenCapturePolicyReader = reader;
}

/**
 * Reference-counted controller for Android `FLAG_SECURE` and Android 13+
 * Recents screenshot blanking. Sensitive screens (mnemonic, import, PIN setup,
 * unlock) acquire a lock token on mount and release it cleanly on unmount.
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
