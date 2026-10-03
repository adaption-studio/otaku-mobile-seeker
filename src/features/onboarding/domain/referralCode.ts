/** Referral code normalization/validation. Pure, React-free. */

const REFERRAL_CODE_PATTERN = /^[A-Z0-9]{4,16}$/;

export function normalizeReferralCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function isValidReferralCodeFormat(code: string): boolean {
  return REFERRAL_CODE_PATTERN.test(code);
}
