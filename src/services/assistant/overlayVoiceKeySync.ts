import { Platform } from 'react-native';

import { Env } from '@/config/environment';
import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';
import { refreshSessionWithQueue } from '@/services/auth/sessionRefresh';
import { sessionStore } from '@/services/auth/sessionStore';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';
import {
  runClearLocalOverlayVoiceKey,
  runOverlayVoiceKeyProvision,
  type IssueVoiceKeyResponse,
  type OverlayVoiceKeySyncDeps,
} from './overlayVoiceKeySyncCore';
import { VoiceAssistantService } from './voiceAssistant';

const defaultDeps: OverlayVoiceKeySyncDeps = {
  isAndroid: () => Platform.OS === 'android',
  isNativeAssistantAvailable: () => VoiceAssistantService.isAvailable(),
  nowMs: () => Date.now(),
  getMetadataRaw: () => nonSecretStorage.getString(StorageKeys.overlayVoiceKeyMeta),
  setMetadataRaw: (value) => nonSecretStorage.setString(StorageKeys.overlayVoiceKeyMeta, value),
  removeMetadataRaw: () => nonSecretStorage.remove(StorageKeys.overlayVoiceKeyMeta),
  ensureSessionLoaded: async () => {
    await sessionStore.ensureLoaded();

    if (sessionStore.getAccessToken() !== null && sessionStore.isAccessTokenExpired()) {
      try {
        await refreshSessionWithQueue();
      } catch {
        // apiClient will still attempt refresh on 401 if needed.
      }
    }
  },
  getAccessToken: () => sessionStore.getAccessToken(),
  requestVoiceKey: () =>
    apiClient.request<IssueVoiceKeyResponse, { deviceLabel: string }>({
      method: 'POST',
      path: Endpoints.auth.voiceKey,
      body: { deviceLabel: 'android-assistant-overlay' },
      auth: true,
      parse: parseJsonBody<IssueVoiceKeyResponse>,
    }),
  sealCredential: (apiBaseUrl, apiKey) =>
    VoiceAssistantService.setOverlayVoiceCredential(apiBaseUrl, apiKey),
  clearSealedCredential: () => VoiceAssistantService.clearOverlayVoiceCredential(),
  apiBaseUrl: Env.apiBaseUrl,
};

let inFlightProvision: Promise<void> | null = null;

/**
 * Silently provisions and seals a scoped device Voice API key (`otkv1_...`) inside
 * AndroidKeyStore so the system assistant overlay works reliably outside the app
 * with zero user setup. Only non-secret expiry metadata is kept in MMKV.
 */
export async function ensureOverlayVoiceKeyProvisioned(walletAddress: string): Promise<void> {
  if (inFlightProvision !== null) {
    return await inFlightProvision;
  }

  const task = runOverlayVoiceKeyProvision(walletAddress, defaultDeps).finally(() => {
    if (inFlightProvision === task) {
      inFlightProvision = null;
    }
  });

  inFlightProvision = task;
  await task;
}

/** Clears local AndroidKeyStore voice credentials and metadata on wallet logout. */
export async function clearLocalOverlayVoiceKey(): Promise<void> {
  await runClearLocalOverlayVoiceKey(defaultDeps);
}
