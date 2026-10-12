import { ApiError } from '@/services/api/apiError';
import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

export type PushPlatform = 'expo' | 'ios' | 'android';

export type PushRegistration = {
  success: boolean;
  message?: string;
  tokenId?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type PushUnregistration = { success: boolean; message?: string };

/** Decode contract for both push endpoints. */
export interface PushResponseEnvelope {
  success?: boolean;
  message?: string;
  token_id?: string;
  created_at?: string;
  updated_at?: string;
  error?: string;
  code?: string;
}

function assertPushSuccess(envelope: PushResponseEnvelope, fallback: string): void {
  if (envelope.success === false) {
    throw new ApiError(
      envelope.error ?? envelope.message ?? fallback,
      'unknown',
      0,
      null,
      undefined,
      envelope.code ?? null,
    );
  }
}

/**
 * POST /api/v1/push/register — register an Expo push token for the
 * authenticated wallet. Body `{ pushToken, platform }`; the bearer token is
 * attached automatically by the API client.
 */
export async function registerPushToken(
  pushToken: string,
  platform: PushPlatform = 'expo',
): Promise<PushRegistration> {
  const envelope = await apiClient.request<PushResponseEnvelope, { pushToken: string; platform: PushPlatform }>({
    method: 'POST',
    path: Endpoints.push.register,
    body: { pushToken, platform },
    auth: true,
    parse: parseJsonBody<PushResponseEnvelope>,
  });

  assertPushSuccess(envelope, 'Push registration failed.');

  return {
    success: true,
    message: envelope.message,
    tokenId: envelope.token_id,
    createdAt: envelope.created_at,
    updatedAt: envelope.updated_at,
  };
}

/**
 * POST /api/v1/push/unregister — remove an Expo push token. Body `{ pushToken }`.
 */
export async function unregisterPushToken(pushToken: string): Promise<PushUnregistration> {
  const envelope = await apiClient.request<PushResponseEnvelope, { pushToken: string }>({
    method: 'POST',
    path: Endpoints.push.unregister,
    body: { pushToken },
    auth: true,
    parse: parseJsonBody<PushResponseEnvelope>,
  });

  assertPushSuccess(envelope, 'Push unregistration failed.');

  return { success: true, message: envelope.message };
}
