import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { setNativeVaultSecurityForTests } from '../nativeVaultSecurity';
import { ScreenSecurityService } from '../screenSecurity';

describe('ScreenSecurityService', () => {
  const recordedStates: boolean[] = [];

  beforeEach(() => {
    recordedStates.length = 0;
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
    setNativeVaultSecurityForTests(null);
  });

  it('allows screenshots by default when no secret-key screen holds a lock', () => {
    ScreenSecurityService.sync();

    expect(ScreenSecurityService.isSecureRequired()).toBe(false);
    expect(recordedStates).toEqual([false]);
  });

  it('maintains reference-counted FLAG_SECURE only while secret-key screens hold locks', () => {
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
    expect(ScreenSecurityService.isSecureRequired()).toBe(false);
    expect(recordedStates).toEqual([true, true, true, false]);
  });
});
