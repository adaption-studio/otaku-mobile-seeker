import { Env } from '@/config/environment';

export type ReferralValidation = { valid: boolean; message?: string };

/**
 * Validate a referral code. When no API is configured (`EXPO_PUBLIC_REFERRAL_API_URL`),
 * validation is format-only (handled by the caller) and this returns valid.
 */
export async function validateReferralCode(code: string): Promise<ReferralValidation> {
  if (Env.referralApiUrl === '') {
    return { valid: true };
  }

  const response = await fetch(`${Env.referralApiUrl}/referral/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });

  if (response.ok) {
    return { valid: true };
  }

  if (response.status === 404 || response.status === 400) {
    return { valid: false, message: 'Invalid referral code.' };
  }

  throw new Error('Failed to validate referral code. Please try again.');
}
