/**
 * Formats a fiat balance in USD.
 *
 * Examples:
 * - 0 -> "$0.00"
 * - 0.045 -> "$0.045"
 * - 270.3 -> "$270.30"
 * - 10000000 -> "$10,000,000.00"
 */
export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) {
    return '$0.00';
  }

  if (amount >= 1) {
    const formatted = amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    return `$${formatted}`;
  }

  // Small values below $1 (e.g. $0.045 or micro-caps)
  if (amount >= 0.01) {
    return `$${amount.toFixed(3)}`;
  }

  return `$${amount.toFixed(4)}`;
}

/**
 * Formats a market cap into compact human-readable representation.
 *
 * Examples:
 * - 580000 -> "$580K"
 * - 12000000 -> "$12M"
 * - 84500000000 -> "$84.5B"
 */
export function formatMarketCap(mcap: number): string {
  if (!Number.isFinite(mcap) || mcap <= 0) {
    return '$0';
  }

  if (mcap >= 1_000_000_000_000) {
    const val = mcap / 1_000_000_000_000;

    return `$${val >= 10 ? Math.round(val) : val.toFixed(1)}T`;
  }

  if (mcap >= 1_000_000_000) {
    const val = mcap / 1_000_000_000;

    return `$${val >= 10 ? Math.round(val) : val.toFixed(1)}B`;
  }

  if (mcap >= 1_000_000) {
    const val = mcap / 1_000_000;

    return `$${val >= 10 ? Math.round(val) : val.toFixed(1)}M`;
  }

  if (mcap >= 1_000) {
    const val = mcap / 1_000;

    return `$${Math.round(val)}K`;
  }

  return `$${Math.round(mcap)}`;
}

/**
 * Formats a price percentage change with signed indicator.
 *
 * Examples:
 * - 23.06 -> "+23.06%"
 * - -0.2 -> "-0.20%"
 * - 0 -> "0.00%"
 */
export function formatPercentChange(percent: number): string {
  if (!Number.isFinite(percent) || percent === 0) {
    return '0.00%';
  }

  const sign = percent > 0 ? '+' : '';

  return `${sign}${percent.toFixed(2)}%`;
}

/**
 * Shortens a public key or wallet address with an ellipsis in the middle.
 *
 * Example:
 * - "7xKXtg2CW87d9aLk4fNm45Xp9Zg8hR3t4b9q" -> "7xKX...4b9q"
 */
export function formatShortAddress(address: string, chars = 4): string {
  if (!address || address.length <= chars * 2) {
    return address;
  }

  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}
