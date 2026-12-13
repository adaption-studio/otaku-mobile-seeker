import {
  CURRENCY_OPTIONS,
  type CurrencyOption,
  LANGUAGE_OPTIONS,
  type LanguageOption,
} from './profileTypes';

/**
 * Ensures username begins with an @ symbol and strips illegal whitespace/special characters.
 */
export function normalizeUsername(raw: string): string {
  const trimmed = raw.trim();

  if (!trimmed) {
    return '';
  }

  const withoutAt = trimmed.replace(/^@+/, '');
  const sanitized = withoutAt.replace(/[^a-zA-Z0-9._]/g, '');

  return sanitized.length > 0 ? `@${sanitized}` : '';
}

/**
 * Validates whether a username conforms to allowed handle constraints (3-20 characters).
 */
export function isValidUsername(username: string): boolean {
  const normalized = normalizeUsername(username);

  if (!normalized.startsWith('@')) {
    return false;
  }

  const handle = normalized.slice(1);

  return handle.length >= 3 && handle.length <= 20;
}

/**
 * Returns currency symbol for display.
 */
export function getCurrencySymbol(currency: CurrencyOption): string {
  switch (currency) {
    case 'USD':
      return '$';
    case 'SOL':
      return '◎';
    case 'EUR':
      return '€';
    case 'GBP':
      return '£';
    case 'JPY':
      return '¥';
    case 'NGN':
      return '₦';
    case 'INR':
      return '₹';
    case 'BRL':
      return 'R$';
    case 'VND':
      return '₫';
    case 'PHP':
      return '₱';
    case 'PKR':
      return '₨';
  }
}

/**
 * Returns short display label for the selected currency (e.g. "USD ($)").
 */
export function getCurrencyLabel(currency: CurrencyOption): string {
  const match = CURRENCY_OPTIONS.find((item) => item.code === currency);

  return match?.label ?? `${currency} (${getCurrencySymbol(currency)})`;
}

/**
 * Returns native display label for the selected language (e.g. "Español").
 */
export function getLanguageLabel(language: LanguageOption): string {
  const match = LANGUAGE_OPTIONS.find((item) => item.code === language);

  return match?.nativeLabel ?? 'English';
}
