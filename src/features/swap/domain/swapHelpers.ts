const MAX_INTEGER_DIGITS = 12;

export const NATIVE_SOL_MINT_ADDRESS = 'So11111111111111111111111111111111111111112';

/** Native SOL reserved on Send to cover base + priority transaction fees. */
export const SEND_SOL_FEE_RESERVE = 0.001;

/** Native SOL reserved on Swap to cover base/priority fees + WSOL/ATA rent (~0.00204 SOL). */
export const SWAP_SOL_FEE_RESERVE = 0.005;

export function isNativeSolAsset(token: {
  readonly id: string;
  readonly ticker: string;
  readonly mint?: string;
}): boolean {
  if (token.id.toLowerCase() === 'sol') {
    return true;
  }

  if (token.mint === NATIVE_SOL_MINT_ADDRESS) {
    return true;
  }

  return token.ticker.replace(/^\$/u, '').trim().toUpperCase() === 'SOL';
}

export function formatCleanTicker(ticker: string): string {
  return ticker.replace(/^\$/u, '').trim();
}

export function formatTokenBalanceDisplay(balance: number, ticker: string): string {
  const unit = formatCleanTicker(ticker);

  if (!Number.isFinite(balance) || balance <= 0) {
    return `0 ${unit}`;
  }

  if (balance < 0.0001) {
    return `${balance.toFixed(6).replace(/\.?0+$/u, '')} ${unit}`;
  }

  if (balance < 1) {
    return `${balance.toFixed(4).replace(/\.?0+$/u, '')} ${unit}`;
  }

  if (balance < 1_000) {
    return `${balance.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 4,
    })} ${unit}`;
  }

  return `${balance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${unit}`;
}

/**
 * Computes an exact floored decimal input string for `50%` or `MAX` quick-fill.
 * Floors at `decimals` so floating-point rounding never exceeds spendable wallet balance.
 */
export function computeQuickFillAmount(input: {
  readonly balance: number;
  readonly fraction: 0.5 | 1;
  readonly decimals?: number;
  readonly feeReserve?: number;
}): string {
  const safeDecimals = Math.max(0, Math.min(9, Math.trunc(input.decimals ?? 9)));
  const reserve = Math.max(0, input.feeReserve ?? 0);
  const spendable = Number.isFinite(input.balance) ? Math.max(0, input.balance - reserve) : 0;

  if (spendable <= 0) {
    return '0';
  }

  const target = spendable * input.fraction;

  if (safeDecimals === 0) {
    const whole = Math.floor(target + 1e-9);

    return whole > 0 ? String(whole) : '0';
  }

  const scale = 10 ** safeDecimals;
  const flooredUnits = Math.floor(target * scale + 1e-9);

  if (flooredUnits <= 0) {
    return '0';
  }

  const formatted = (flooredUnits / scale).toFixed(safeDecimals).replace(/\.?0+$/u, '');

  return formatted.length > 0 ? formatted : '0';
}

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
