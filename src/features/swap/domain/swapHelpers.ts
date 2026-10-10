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
