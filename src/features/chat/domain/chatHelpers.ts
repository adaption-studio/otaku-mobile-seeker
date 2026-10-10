export interface PercentChangeResult {
  text: string;
  isPositive: boolean;
}

export function formatPrice(value: number | string | undefined | null): string {
  if (value === undefined || value === null) return '$0.00';

  const num = Number(value);

  if (Number.isNaN(num)) return '$0.00';

  if (num < 0.0001) return `$${num.toFixed(6)}`;

  if (num < 1) return `$${num.toFixed(4)}`;

  return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatPercentChange(value: number | string | undefined | null): PercentChangeResult {
  if (value === undefined || value === null) {
    return { text: '+0.00%', isPositive: true };
  }

  const num = Number(value);

  if (Number.isNaN(num)) {
    return { text: '+0.00%', isPositive: true };
  }

  const isPositive = num >= 0;
  const prefix = isPositive ? '+' : '';

  return {
    text: `${prefix}${num.toFixed(2)}%`,
    isPositive,
  };
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${Math.max(1, Math.round(seconds))}s`;
  }

  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);

  return `${mins}m ${secs}s`;
}
