import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { setNativeVaultSecurityForTests } from '../nativeVaultSecurity';
import {
  ScreenSecurityService,
  setScreenCapturePolicyReaderForTests,
} from '../screenSecurity';

describe('ScreenSecurityService', () => {
  const recordedStates: boolean[] = [];

  let allowScreenCapture = true;

  beforeEach(() => {
    recordedStates.length = 0;
    allowScreenCapture = true;
    setScreenCapturePolicyReaderForTests(() => allowScreenCapture);
    setNativeVaultSecurityForTests({
      async derivePbkdf2Sha512Hex() {
        return '';
      },
      async hardwareSeal(plaintext) {
        return plaintext;
      },
      async hardwareOpen(sealedPayload) {
        return sealedPayload;
      },
      async biometricSeal(plaintext) {
        return plaintext;
      },
      async biometricOpen(sealedPayload) {
        return sealedPayload;
      },
      async clearBiometricKey() {
        return true;
      },
      async getPinLockoutRemainingMs() {
        return 0;
      },
      async recordPinFailure() {
        return { failedAttempts: 0, lockoutMs: 0 };
      },
      async resetPinFailures() {
        return true;
      },
      async setWindowSecure(secure) {
        recordedStates.push(secure);

        return true;
      },
    });
  });

  afterEach(() => {
    setScreenCapturePolicyReaderForTests(null);
    setNativeVaultSecurityForTests(null);
  });

  it('maintains reference-counted FLAG_SECURE across overlapping sensitive screens', () => {
    const releaseFirst = ScreenSecurityService.acquire();
    const releaseSecond = ScreenSecurityService.acquire();

    expect(ScreenSecurityService.getActiveLockCount()).toBe(2);
    expect(recordedStates).toEqual([true, true]);

    releaseFirst();
    expect(ScreenSecurityService.getActiveLockCount()).toBe(1);
    expect(recordedStates).toEqual([true, true, true]);

    releaseFirst();
    expect(ScreenSecurityService.getActiveLockCount()).toBe(1);

    releaseSecond();
    expect(ScreenSecurityService.getActiveLockCount()).toBe(0);
    expect(recordedStates).toEqual([true, true, true, false]);
  });

  it('keeps FLAG_SECURE active globally when screen capture is disabled in settings', () => {
    allowScreenCapture = false;
    ScreenSecurityService.sync();

    const release = ScreenSecurityService.acquire();
    release();

    expect(recordedStates).toEqual([true, true, true]);
  });
});
