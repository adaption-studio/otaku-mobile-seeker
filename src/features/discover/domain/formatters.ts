/**
 * Format token market cap with compact notation (e.g. $580K, $1.2M, $35B).
 */
export function formatMarketCap(mcap: number): string {
  if (mcap >= 1_000_000_000) {
    const val = mcap / 1_000_000_000;

    return `$${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}B`;
  }

  if (mcap >= 1_000_000) {
    const val = mcap / 1_000_000;

    return `$${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}M`;
  }

  if (mcap >= 1_000) {
    const val = mcap / 1_000;

    return `$${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}K`;
  }

  return `$${mcap.toFixed(0)}`;
}

/**
 * Format percent change with leading plus sign for positive values (e.g. +23.06%, -0.2%).
 */
export function formatPercentChange(percent: number): string {
  if (!Number.isFinite(percent) || percent === 0) {
    return '0.00%';
  }

  const sign = percent > 0 ? '+' : '';

  const formatted =
    Math.abs(percent) < 1 && Number.isInteger(Math.round(percent * 100) / 10)
      ? percent.toFixed(1)
      : percent.toFixed(2);

  return `${sign}${formatted}%`;
}

const SUBSCRIPT_DIGITS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];

function toSubscript(count: number): string {
  return String(count)
    .split('')
    .map((digit) => SUBSCRIPT_DIGITS[Number(digit)] ?? digit)
    .join('');
}

/**
 * Format token price in USD with dynamic decimals and subscript zero counts for micro-prices.
 * Examples: $152.40, $1.25, $0.045, $0.00045, $0.0₅412
 */
export function formatPriceUsd(price: number): string {
  if (!Number.isFinite(price) || price === 0) {
    return '$0.00';
  }

  const abs = Math.abs(price);
  const sign = price < 0 ? '-' : '';

  if (abs >= 1_000) {
    return `${sign}$${abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  if (abs >= 1) {
    return `${sign}$${abs.toFixed(2)}`;
  }

  if (abs >= 0.01) {
    return `${sign}$${abs.toFixed(3)}`;
  }

  if (abs >= 0.0001) {
    return `${sign}$${abs.toFixed(5)}`;
  }

  const fixed = abs.toFixed(18);
  const decimalPart = fixed.split('.')[1] ?? '';
  const match = decimalPart.match(/^(0+)([1-9]\d*)/);

  if (!match) {
    return `${sign}$${abs.toFixed(5)}`;
  }

  const leadingZeros = match[1].length;
  const sig = match[2].slice(0, 4).replace(/0+$/u, '') || match[2].slice(0, 1);

  return `${sign}$0.0${toSubscript(leadingZeros)}${sig}`;
}
