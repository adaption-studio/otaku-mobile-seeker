export type NativePinFailureOutcome = {
  failedAttempts: number;
  lockoutMs: number;
};

export interface NativeVaultSecurityBridge {
  derivePbkdf2Sha512Hex(
    password: string,
    saltHex: string,
    iterations: number,
    keyLengthBytes: number
  ): Promise<string>;
  hardwareSeal(plaintext: string): Promise<string>;
  hardwareOpen(sealedPayload: string): Promise<string>;
  biometricSeal(plaintext: string): Promise<string>;
  biometricOpen(
    sealedPayload: string,
    promptTitle: string,
    cancelLabel: string
  ): Promise<string | null>;
  clearBiometricKey(): Promise<boolean>;
  getPinLockoutRemainingMs(): Promise<number>;
  recordPinFailure(): Promise<NativePinFailureOutcome>;
  resetPinFailures(): Promise<boolean>;
  setWindowSecure(secure: boolean): Promise<boolean>;
  minimizeApp?(): Promise<boolean>;
}

type ExpoGlobalWithSecurity = {
  expo?: {
    modules?: {
      NativeVaultSecurity?: NativeVaultSecurityBridge;
    };
  };
};

let bridgeOverride: NativeVaultSecurityBridge | null = null;

function resolveNativeBridge(): NativeVaultSecurityBridge | null {
  if (bridgeOverride !== null) {
    return bridgeOverride;
  }

  // SAFETY: Expo Modules Core registers Kotlin JSI host modules under `globalThis.expo.modules`.
  // Reading via this narrow interface avoids importing `expo-modules-core` inside unit tests.
  const expoGlobal = globalThis as ExpoGlobalWithSecurity;

  return expoGlobal.expo?.modules?.NativeVaultSecurity ?? null;
}

/**
 * Dependency-injection hook for unit tests without module mocking.
 */
export function setNativeVaultSecurityForTests(
  override: NativeVaultSecurityBridge | null
): void {
  bridgeOverride = override;
}

/**
 * TypeScript boundary for `modules/native-vault-security`.
 * Provides off-thread BoringSSL HMAC-peppered PBKDF2-SHA512, StrongBox/TEE
 * AES-GCM sealing, kernel `CryptoObject`-bound `BiometricPrompt` RSA-OAEP
 * key wrapping, persistent native lockout storage, and window `FLAG_SECURE`.
 */
export const nativeVaultSecurity = {
  isAvailable(): boolean {
    return resolveNativeBridge() !== null;
  },

  async derivePbkdf2Sha512Hex(
    password: string,
    saltHex: string,
    iterations: number,
    keyLengthBytes: number
  ): Promise<string> {
    const bridge = resolveNativeBridge();

    if (bridge === null) {
      throw new Error('[NativeVaultSecurity] Native crypto module is unavailable');
    }

    return bridge.derivePbkdf2Sha512Hex(password, saltHex, iterations, keyLengthBytes);
  },

  async hardwareSeal(plaintext: string): Promise<string> {
    const bridge = resolveNativeBridge();

    if (bridge === null) {
      throw new Error('[NativeVaultSecurity] Native hardware keystore is unavailable');
    }

    return bridge.hardwareSeal(plaintext);
  },

  async hardwareOpen(sealedPayload: string): Promise<string> {
    const bridge = resolveNativeBridge();

    if (bridge === null) {
      throw new Error('[NativeVaultSecurity] Native hardware keystore is unavailable');
    }

    return bridge.hardwareOpen(sealedPayload);
  },

  async biometricSeal(plaintext: string): Promise<string> {
    const bridge = resolveNativeBridge();

    if (bridge === null) {
      throw new Error('[NativeVaultSecurity] Native biometric keystore is unavailable');
    }

    return bridge.biometricSeal(plaintext);
  },

  async biometricOpen(
    sealedPayload: string,
    promptTitle: string,
    cancelLabel: string
  ): Promise<string | null> {
    const bridge = resolveNativeBridge();

    if (bridge === null) {
      return null;
    }

    return bridge.biometricOpen(sealedPayload, promptTitle, cancelLabel);
  },

  async clearBiometricKey(): Promise<boolean> {
    const bridge = resolveNativeBridge();

    if (bridge === null) {
      return false;
    }

    return bridge.clearBiometricKey();
  },

  async getPinLockoutRemainingMs(): Promise<number> {
    const bridge = resolveNativeBridge();

    if (bridge === null) {
      return 0;
    }

    return bridge.getPinLockoutRemainingMs();
  },

  async recordPinFailure(): Promise<NativePinFailureOutcome> {
    const bridge = resolveNativeBridge();

    if (bridge === null) {
      return { failedAttempts: 0, lockoutMs: 0 };
    }

    return bridge.recordPinFailure();
  },

  async resetPinFailures(): Promise<void> {
    const bridge = resolveNativeBridge();

    if (bridge === null) {
      return;
    }

    await bridge.resetPinFailures();
  },

  async setWindowSecure(secure: boolean): Promise<boolean> {
    const bridge = resolveNativeBridge();

    if (bridge === null) {
      return false;
    }

    try {
      return await bridge.setWindowSecure(secure);
    } catch (err: unknown) {
      console.error(
        '[NativeVaultSecurity] Failed to update window FLAG_SECURE:',
        err instanceof Error ? err.message : String(err)
      );

      return false;
    }
  },

  async minimizeApp(): Promise<boolean> {
    const bridge = resolveNativeBridge();

    if (bridge === null || !bridge.minimizeApp) {
      return false;
    }

    try {
      return await bridge.minimizeApp();
    } catch (err: unknown) {
      console.error(
        '[NativeVaultSecurity] Failed to minimize app after external request:',
        err instanceof Error ? err.message : String(err)
      );

      return false;
    }
  },
};
