import { z } from 'zod';

import {
  isValidUsername,
  normalizeUsernameInput,
  USERNAME_PATTERN,
} from '@/features/profile/domain/usernameValidation';
import { request } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { parseJsonBody } from '@/services/api/json';

export { isValidUsername, normalizeUsernameInput, USERNAME_PATTERN };

const userProfileRecordSchema = z.object({
  walletId: z.string(),
  publicKey: z.string(),
  username: z.string(),
  displayName: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
  language: z.string().optional(),
  currency: z.string().optional(),
});

const profileResponseEnvelopeSchema = z.object({
  success: z.literal(true),
  data: userProfileRecordSchema,
});

const usernameCheckEnvelopeSchema = z.object({
  success: z.literal(true),
  username: z.string(),
  available: z.boolean(),
});

export type BackendUserProfile = z.infer<typeof userProfileRecordSchema>;

export async function fetchUserProfile(): Promise<BackendUserProfile> {
  return request({
    method: 'GET',
    path: Endpoints.user.profile,
    auth: true,
    parse: (raw) => profileResponseEnvelopeSchema.parse(parseJsonBody(raw)).data,
  });
}

export async function checkUsernameAvailability(
  rawUsername: string,
): Promise<{ readonly username: string; readonly available: boolean }> {
  const clean = normalizeUsernameInput(rawUsername);

  return request({
    method: 'GET',
    path: Endpoints.user.checkUsername,
    query: { username: clean },
    auth: true,
    retry: false,
    parse: (raw) => {
      const parsed = usernameCheckEnvelopeSchema.parse(parseJsonBody(raw));

      return { username: parsed.username, available: parsed.available };
    },
  });
}

export async function updateUserProfile(patch: {
  readonly username?: string;
}): Promise<BackendUserProfile> {
  return request({
    method: 'PATCH',
    path: Endpoints.user.profile,
    body: patch,
    auth: true,
    retry: false,
    parse: (raw) => profileResponseEnvelopeSchema.parse(parseJsonBody(raw)).data,
  });
}
