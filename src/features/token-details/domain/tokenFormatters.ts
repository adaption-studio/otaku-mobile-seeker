/**
 * Pure formatters for token details display
 */

const SUBSCRIPT_DIGITS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];

function toSubscript(count: number): string {
  return String(count)
    .split('')
    .map((digit) => SUBSCRIPT_DIGITS[Number(digit)] ?? digit)
    .join('');
}

function formatMicroPrice(value: number, significantDigits = 4): string {
  const fixed = value.toFixed(18);
  const decimalPart = fixed.split('.')[1] ?? '';
  const match = decimalPart.match(/^(0+)([1-9]\d*)/);

  if (!match) {
    return `$${value.toFixed(5)}`;
  }

  const leadingZeros = match[1].length;
  const sig = match[2].slice(0, significantDigits).replace(/0+$/u, '') || match[2].slice(0, 1);

  return `$0.0${toSubscript(leadingZeros)}${sig}`;
}

export function formatPrice(value: number): string {
  const abs = Math.abs(value);

  if (!Number.isFinite(value) || abs === 0) {
    return '$0.00';
  }

  const sign = value < 0 ? '-' : '';

  if (abs >= 1) {
    return `${sign}$${abs.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  if (abs >= 0.01) {
    return `${sign}$${abs.toFixed(3)}`;
  }

  if (abs >= 0.0001) {
    return `${sign}$${abs.toFixed(5)}`;
  }

  return `${sign}${formatMicroPrice(abs)}`;
}

export function formatChangePercent(percent: number): string {
  const sign = percent >= 0 ? '+' : '';

  return `${sign}${percent.toFixed(2)}%`;
}

export function formatChangeAmount(amount: number): string {
  const absAmount = Math.abs(amount);

  if (absAmount > 0 && absAmount < 0.01) {
    return `(${formatPrice(absAmount)})`;
  }

  return `($${absAmount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })})`;
}

export function formatFullChange(percent: number, amount: number): string {
  const percentStr = formatChangePercent(percent);
  const amountStr = formatChangeAmount(amount);

  return `${percentStr}   ${amountStr}`;
}
