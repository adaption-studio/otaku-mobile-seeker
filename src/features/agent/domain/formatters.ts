import type { AgentStatus } from './agentTypes';

/**
 * Formats USD balance accurately up to 100k+ with comma grouping and 2 decimal places.
 * Examples:
 *   20.3 -> "$20.30"
 *   1450.2 -> "$1,450.20"
 *   12560.21 -> "$12,560.21"
 *   100000 -> "$100,000.00"
 */
export function formatAgentBalance(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '$0.00';
  }

  const parts = value.toFixed(2).split('.');
  const integerPart = parts[0]?.replace(/\B(?=(\d{3})+(?!\d))/g, ',') ?? '0';
  const decimalPart = parts[1] ?? '00';

  return `$${integerPart}.${decimalPart}`;
}

/**
 * Formats 24h change amount in USD with explicit +/- sign.
 * Examples:
 *   5.3 -> "+$5.30"
 *   -10.01 -> "-$10.01"
 *   0 when stopped -> "-"
 */
export function format24hChangeAmount(
  amount: number,
  status?: AgentStatus,
): string {
  if (status === 'stopped' && amount === 0) {
    return '-';
  }

  const sign = amount > 0 ? '+' : amount < 0 ? '-' : '';
  const absVal = Math.abs(amount);
  const parts = absVal.toFixed(2).split('.');
  const integerPart = parts[0]?.replace(/\B(?=(\d{3})+(?!\d))/g, ',') ?? '0';
  const decimalPart = parts[1] ?? '00';

  return `${sign}$${integerPart}.${decimalPart}`;
}

/**
 * Formats percentage with explicit +/- sign, or '-' if stopped.
 * Examples:
 *   2.06 -> "+2.06%"
 *   -4.06 -> "-4.06%"
 *   0 when stopped -> "-"
 */
export function formatPercentChange(
  percent: number,
  status?: AgentStatus,
): string {
  if (status === 'stopped' && percent === 0) {
    return '-';
  }

  const sign = percent > 0 ? '+' : '';

  return `${sign}${percent.toFixed(2)}%`;
}

/**
 * Formats uptime in days.
 * Examples:
 *   11 -> "11d"
 */
export function formatUptime(days: number): string {
  return `${Math.max(0, Math.floor(days))}d`;
}
