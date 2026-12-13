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

/**
 * Format token price in USD with dynamic decimals based on magnitude.
 * Examples: $152.40, $1.25, $0.045, $0.00045
 */
export function formatPriceUsd(price: number): string {
  if (price === 0) {
    return '$0.00';
  }

  if (price >= 1_000) {
    return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  if (price >= 1) {
    return `$${price.toFixed(2)}`;
  }

  if (price >= 0.01) {
    return `$${price.toFixed(3)}`;
  }

  if (price >= 0.0001) {
    return `$${price.toFixed(5)}`;
  }

  const exponent = Math.floor(Math.log10(price));
  const decimals = Math.min(10, Math.max(6, Math.abs(exponent) + 2));

  return `$${price.toFixed(decimals)}`;
}
