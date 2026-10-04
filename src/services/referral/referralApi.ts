import { Env } from '@/config/environment';

export type ReferrerInfo = { referralCode: string; publicKey?: string };

export type ReferralValidation = {
  success: boolean;
  valid: boolean;
  message?: string;
  referrer?: ReferrerInfo;
  code?: string;
};

type ValidateResponse = {
  success?: boolean;
  valid?: boolean;
  message?: string;
  error?: string;
  code?: string;
  referrer?: { referralCode?: string; publicKey?: string };
};

/**
 * POST /api/v1/referral/validate (public).
 *
 * Live contract (verified against https://api.otakufinance.trade):
 *   200 -> { success:true, valid:true, message?, referrer?, code? }
 *   400 -> { error:"Validation Error", code:"VALIDATION_ERROR", details:[...] }
 *   404 -> { valid:false, error:"Invalid referral code", code:"INVALID_CODE" }
 */
export async function validateReferralCode(code: string): Promise<ReferralValidation> {
  const response = await fetch(`${Env.apiBaseUrl}/api/v1/referral/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ code }),
  });

  // SAFETY: the Otaku referral API returns JSON for both success and error.
  const data = (await response.json()) as ValidateResponse;

  if (response.ok) {
    const referrerCode = data.referrer?.referralCode;

    return {
      success: true,
      valid: data.valid ?? true,
      message: data.message,
      referrer:
        referrerCode === undefined
          ? undefined
          : { referralCode: referrerCode, publicKey: data.referrer?.publicKey },
      code: data.code,
    };
  }

  if (response.status === 400 || response.status === 404) {
    return {
      success: false,
      valid: false,
      message: data.error ?? data.message ?? 'Invalid referral code.',
    };
  }

  throw new Error('Failed to validate referral code. Please try again.');
}

export type ReferralRegistration = {
  success: boolean;
  message?: string;
  referrer?: ReferrerInfo;
};

type RegisterResponse = {
  success?: boolean;
  message?: string;
  error?: string;
  referrer?: { referralCode?: string; publicKey?: string };
};

/**
 * POST /api/v1/referral/register (requires auth). Called after onboarding/auth so
 * the backend attributes the referral to the new wallet.
 */
export async function registerReferral(
  code: string,
  accessToken: string,
): Promise<ReferralRegistration> {
  const response = await fetch(`${Env.apiBaseUrl}/api/v1/referral/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ code }),
  });

  // SAFETY: the Otaku referral API returns JSON for both success and error.
  const data = (await response.json()) as RegisterResponse;

  if (!response.ok) {
    throw new Error(data.message ?? data.error ?? 'Failed to register referral code.');
  }

  const referrerCode = data.referrer?.referralCode;

  return {
    success: data.success ?? true,
    message: data.message,
    referrer:
      referrerCode === undefined
        ? undefined
        : { referralCode: referrerCode, publicKey: data.referrer?.publicKey },
  };
}
