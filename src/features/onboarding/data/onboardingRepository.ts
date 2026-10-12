import { StorageKeys, type LockMethod } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

/** Persistence for non-secret onboarding progress and lock preferences. */
export const onboardingRepository = {
  hasAcceptedTerms(): boolean {
    return nonSecretStorage.getBoolean(StorageKeys.onboardingAcceptedTerms) ?? false;
  },

  setAcceptedTerms(accepted: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.onboardingAcceptedTerms, accepted);
  },

  isCompleted(): boolean {
    return nonSecretStorage.getBoolean(StorageKeys.onboardingCompleted) ?? false;
  },

  setCompleted(completed: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.onboardingCompleted, completed);
  },

  getReferralCode(): string | undefined {
    return nonSecretStorage.getString(StorageKeys.onboardingReferralCode);
  },

  setReferralCode(code: string): void {
    nonSecretStorage.setString(StorageKeys.onboardingReferralCode, code);
  },

  hasNotificationsEnabled(): boolean {
    return nonSecretStorage.getBoolean(StorageKeys.onboardingNotificationsEnabled) ?? false;
  },

  setNotificationsEnabled(enabled: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.onboardingNotificationsEnabled, enabled);
  },

  hasVoiceAssistantEnabled(): boolean {
    return nonSecretStorage.getBoolean(StorageKeys.onboardingVoiceAssistantEnabled) ?? false;
  },

  setVoiceAssistantEnabled(enabled: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.onboardingVoiceAssistantEnabled, enabled);
  },

  hasCameraEnabled(): boolean {
    return nonSecretStorage.getBoolean(StorageKeys.onboardingCameraEnabled) ?? false;
  },

  setCameraEnabled(enabled: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.onboardingCameraEnabled, enabled);
  },

  hasScreenCaptureEnabled(): boolean {
    return nonSecretStorage.getBoolean(StorageKeys.onboardingScreenCaptureEnabled) ?? false;
  },

  setScreenCaptureEnabled(enabled: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.onboardingScreenCaptureEnabled, enabled);
  },

  isLockEnabled(): boolean {
    return nonSecretStorage.getBoolean(StorageKeys.lockEnabled) ?? false;
  },

  setLockEnabled(enabled: boolean): void {
    nonSecretStorage.setBoolean(StorageKeys.lockEnabled, enabled);
  },

  getLockMethod(): LockMethod {
    return nonSecretStorage.getString(StorageKeys.lockMethod) === 'passcode'
      ? 'passcode'
      : 'biometric';
  },

  setLockMethod(method: LockMethod): void {
    nonSecretStorage.setString(StorageKeys.lockMethod, method);
  },
};
