import { Env } from '@/config/environment';

export type PushPlatform = 'expo' | 'ios' | 'android';

export type PushRegistration = {
  success: boolean;
  message?: string;
  tokenId?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type PushUnregistration = { success: boolean; message?: string };

type PushError = { error?: string; message?: string; code?: string };

type PushRegistrationDto = {
  success?: boolean;
  message?: string;
  token_id?: string;
  created_at?: string;
  updated_at?: string;
};

type PushUnregistrationDto = { success?: boolean; message?: string };

async function post<T, TBody>(path: string, body: TBody, accessToken: string): Promise<T> {
  const response = await fetch(`${Env.apiBaseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });

  // SAFETY: every Otaku API response (success or error) is JSON.
  const data = (await response.json()) as T & PushError;

  if (!response.ok) {
    throw new Error(data.error ?? data.message ?? 'Push request failed.');
  }

  return data;
}

/**
 * POST /api/v1/push/register (auth). Live-verified: 401 MISSING_TOKEN without a
 * bearer token; body `{ pushToken, platform }`.
 */
export async function registerPushToken(
  pushToken: string,
  accessToken: string,
  platform: PushPlatform = 'expo',
): Promise<PushRegistration> {
  const dto = await post<PushRegistrationDto, { pushToken: string; platform: PushPlatform }>(
    '/api/v1/push/register',
    { pushToken, platform },
    accessToken,
  );

  return {
    success: dto.success ?? true,
    message: dto.message,
    tokenId: dto.token_id,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
  };
}

/** POST /api/v1/push/unregister (auth). Body `{ pushToken }`. */
export async function unregisterPushToken(
  pushToken: string,
  accessToken: string,
): Promise<PushUnregistration> {
  const dto = await post<PushUnregistrationDto, { pushToken: string }>(
    '/api/v1/push/unregister',
    { pushToken },
    accessToken,
  );

  return { success: dto.success ?? true, message: dto.message };
}
