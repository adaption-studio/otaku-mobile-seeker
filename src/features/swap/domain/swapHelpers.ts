const MAX_INTEGER_DIGITS = 12;

/**
 * Enforces strict unsigned decimal input (`0-9` and at most one `.`).
 * Strips letters, symbols, spaces, and duplicate decimal points on keystroke or paste.
 */
export function sanitizeDecimalInput(raw: string, maxDecimals = 9): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');

  if (cleaned.length === 0) {
    return '';
  }

  const dotIndex = cleaned.indexOf('.');
  const allowDecimals = maxDecimals > 0;

  if (dotIndex === -1 || !allowDecimals) {
    const integerRaw = dotIndex === -1 ? cleaned : cleaned.slice(0, dotIndex);

    if (integerRaw.length === 0) {
      return '';
    }

    const strippedZeros = integerRaw.replace(/^0+(?=\d)/, '');

    return strippedZeros.slice(0, MAX_INTEGER_DIGITS);
  }

  const beforeDotRaw = cleaned.slice(0, dotIndex);
  const afterDotRaw = cleaned.slice(dotIndex + 1).replace(/\./g, '');

  const normalizedInteger =
    beforeDotRaw.length === 0
      ? '0'
      : beforeDotRaw.replace(/^0+(?=\d)/, '').slice(0, MAX_INTEGER_DIGITS);

  const normalizedFraction = afterDotRaw.slice(0, maxDecimals);

  return `${normalizedInteger}.${normalizedFraction}`;
}

export function calculateSwapOutput(
  inputAmount: number,
  inputPriceUsd: number,
  outputPriceUsd: number,
  feePercent = 0.001,
): number {
  if (inputAmount <= 0 || inputPriceUsd <= 0 || outputPriceUsd <= 0) {
    return 0;
  }

  const grossUsd = inputAmount * inputPriceUsd;
  const netUsd = grossUsd * (1 - feePercent);
  const outputTokens = netUsd / outputPriceUsd;

  return outputTokens;
}

export function formatSwapAmount(amount: number): string {
  if (amount <= 0 || Number.isNaN(amount)) {
    return '0';
  }

  if (amount < 0.0001) {
    return amount.toFixed(6);
  }

  if (amount < 1) {
    return amount.toFixed(4);
  }

  if (amount < 1000) {
    return amount.toFixed(2);
  }

  return amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatDollarAmount(usd: number): string {
  if (usd <= 0 || Number.isNaN(usd)) {
    return '$0.00';
  }

  if (usd < 0.01) {
    return `$${usd.toFixed(4)}`;
  }

  return `$${usd.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Converts a human decimal token string (e.g. `"0.5"`) into an exact base-unit
 * positive integer string (e.g. `"500000000"` for 9 decimals) without float drift.
 * Returns `null` when empty, invalid, or zero.
 */
export function humanAmountToBaseUnits(amountStr: string, decimals = 9): string | null {
  const safeDecimals = Math.max(0, Math.min(18, Math.trunc(decimals)));
  const cleaned = sanitizeDecimalInput(amountStr, safeDecimals);

  if (cleaned.length === 0) {
    return null;
  }

  const dotIndex = cleaned.indexOf('.');
  const integerPart = dotIndex === -1 ? cleaned : cleaned.slice(0, dotIndex);
  const rawFraction = dotIndex === -1 ? '' : cleaned.slice(dotIndex + 1);
  const paddedFraction = rawFraction.slice(0, safeDecimals).padEnd(safeDecimals, '0');
  const combined = `${integerPart}${paddedFraction}`.replace(/^0+/u, '');

  return combined.length > 0 ? combined : null;
}

/**
 * Converts a token base-unit integer (string or number) into a human decimal amount.
 */
export function baseUnitsToHumanAmount(rawBaseUnits: string | number, decimals = 9): number {
  const safeDecimals = Math.max(0, Math.min(18, Math.trunc(decimals)));
  const numeric = Number(rawBaseUnits);

  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 0;
  }

  return numeric / 10 ** safeDecimals;
}
