/**
 * Pure formatters for token details display
 */

export function formatPrice(value: number): string {
  if (value === 0) {
    return '$0.00';
  }

  if (value >= 1) {
    return `$${value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  if (value >= 0.01) {
    return `$${value.toFixed(3)}`;
  }

  return `$${value.toFixed(5)}`;
}

export function formatChangePercent(percent: number): string {
  const sign = percent >= 0 ? '+' : '';

  return `${sign}${percent.toFixed(2)}%`;
}

export function formatChangeAmount(amount: number): string {
  const absAmount = Math.abs(amount);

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
