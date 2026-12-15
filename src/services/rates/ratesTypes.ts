export type CurrencyCode =
  | 'USD'
  | 'SOL'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'NGN'
  | 'INR'
  | 'BRL'
  | 'VND'
  | 'PHP'
  | 'PKR';

export const CURRENCY_CODES: readonly CurrencyCode[] = [
  'USD',
  'SOL',
  'EUR',
  'GBP',
  'JPY',
  'NGN',
  'INR',
  'BRL',
  'VND',
  'PHP',
  'PKR',
];

export type FiatRatesSnapshot = {
  /** Multiplier from 1 USD -> target currency (e.g. EUR: 0.92, JPY: 150.2). */
  usdMultipliers: Partial<Record<CurrencyCode, number>>;
  /** Optional SOL price in USD when provided by backend or portfolio. */
  solPriceUsd: number | null;
  fetchedAt: number;
};

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  SOL: '◎',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  NGN: '₦',
  INR: '₹',
  BRL: 'R$',
  VND: '₫',
  PHP: '₱',
  PKR: '₨',
};

const ZERO_DECIMAL_CURRENCIES: ReadonlySet<CurrencyCode> = new Set(['JPY', 'VND']);

export function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCY_CODES.some((code) => code === value);
}

export function getCurrencySymbol(currency: CurrencyCode): string {
  return CURRENCY_SYMBOLS[currency];
}

export function getCurrencyMultiplier(
  currency: CurrencyCode,
  snapshot: FiatRatesSnapshot | null,
  solPriceUsdOverride?: number | null,
): number {
  if (currency === 'USD') {
    return 1;
  }

  if (currency === 'SOL') {
    const solUsd = solPriceUsdOverride ?? snapshot?.solPriceUsd ?? null;

    if (solUsd !== null && Number.isFinite(solUsd) && solUsd > 0) {
      return 1 / solUsd;
    }

    return 1;
  }

  const rate = snapshot?.usdMultipliers[currency];

  if (rate !== undefined && Number.isFinite(rate) && rate > 0) {
    return rate;
  }

  return 1;
}

export function convertUsdToCurrency(
  usdAmount: number,
  currency: CurrencyCode,
  snapshot: FiatRatesSnapshot | null,
  solPriceUsdOverride?: number | null,
): number {
  if (!Number.isFinite(usdAmount)) {
    return 0;
  }

  return usdAmount * getCurrencyMultiplier(currency, snapshot, solPriceUsdOverride);
}

export function formatCurrencyAmount(
  usdAmount: number,
  currency: CurrencyCode,
  snapshot: FiatRatesSnapshot | null,
  options?: {
    fractionDigits?: number;
    solPriceUsdOverride?: number | null;
  },
): string {
  const symbol = getCurrencySymbol(currency);

  if (!Number.isFinite(usdAmount) || usdAmount === 0) {
    if (currency === 'SOL') {
      return `${symbol}0.00`;
    }

    return ZERO_DECIMAL_CURRENCIES.has(currency) ? `${symbol}0` : `${symbol}0.00`;
  }

  const converted = convertUsdToCurrency(
    usdAmount,
    currency,
    snapshot,
    options?.solPriceUsdOverride,
  );

  const abs = Math.abs(converted);
  const sign = converted < 0 ? '-' : '';

  if (currency === 'SOL') {
    const decimals = options?.fractionDigits ?? (abs >= 1 ? 3 : 4);

    return `${sign}${symbol}${abs.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}`;
  }

  if (options?.fractionDigits !== undefined) {
    return `${sign}${symbol}${abs.toLocaleString('en-US', {
      minimumFractionDigits: options.fractionDigits,
      maximumFractionDigits: options.fractionDigits,
    })}`;
  }

  if (ZERO_DECIMAL_CURRENCIES.has(currency) && abs >= 1) {
    return `${sign}${symbol}${Math.round(abs).toLocaleString('en-US')}`;
  }

  if (abs >= 1) {
    return `${sign}${symbol}${abs.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  if (abs >= 0.01) {
    return `${sign}${symbol}${abs.toFixed(3)}`;
  }

  return `${sign}${symbol}${abs.toFixed(4)}`;
}

export function formatMarketCapCurrency(
  usdMarketCap: number,
  currency: CurrencyCode,
  snapshot: FiatRatesSnapshot | null,
  solPriceUsdOverride?: number | null,
): string {
  const symbol = getCurrencySymbol(currency);

  if (!Number.isFinite(usdMarketCap) || usdMarketCap <= 0) {
    return `${symbol}0`;
  }

  const converted = convertUsdToCurrency(
    usdMarketCap,
    currency,
    snapshot,
    solPriceUsdOverride,
  );

  if (converted >= 1_000_000_000_000) {
    const val = converted / 1_000_000_000_000;

    return `${symbol}${val >= 10 ? Math.round(val) : val.toFixed(1)}T`;
  }

  if (converted >= 1_000_000_000) {
    const val = converted / 1_000_000_000;

    return `${symbol}${val >= 10 ? Math.round(val) : val.toFixed(1)}B`;
  }

  if (converted >= 1_000_000) {
    const val = converted / 1_000_000;

    return `${symbol}${val >= 10 ? Math.round(val) : val.toFixed(1)}M`;
  }

  if (converted >= 1_000) {
    const val = converted / 1_000;

    return `${symbol}${Math.round(val)}K`;
  }

  return `${symbol}${Math.round(converted)}`;
}
