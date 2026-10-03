import * as LocalAuthentication from 'expo-local-authentication';

/**
 * Device-level authentication boundary.
 *
 * We never store a PIN/passcode — the OS holds the credential. `biometric` uses
 * biometrics with device-passcode fallback; `passcode` relies on the device
 * credential. Only the chosen method (a non-secret preference) is persisted.
 */
export type AuthMethod = 'biometric' | 'passcode';

/** True when the device has biometric hardware with enrolled biometrics. */
export async function isBiometricAvailable(): Promise<boolean> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();

  return hasHardware && isEnrolled;
}

/** True when the device has any enrolled credential (biometric or passcode). */
export async function isDeviceAuthAvailable(): Promise<boolean> {
  return LocalAuthentication.hasHardwareAsync();
}

/**
 * Prompt the OS to authenticate the user. Returns true on success. Never rejects
 * for a user cancel — callers handle `false`.
 */
export async function authenticate(reason: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    cancelLabel: 'Cancel',
    fallbackLabel: 'Use passcode',
    disableDeviceFallback: false,
  });

  return result.success;
}
