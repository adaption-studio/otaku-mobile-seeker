const STABLECOIN_SYMBOLS = new Set(['USDC', 'USDT', 'PYUSD', 'USD1', 'USDS']);

const SOL_SYMBOLS = new Set(['SOL', 'WSOL']);

export type YieldUsdConversion = {
  readonly usdValue: number;
  readonly tokenAmount: number;
  readonly displayAmount: string;
  readonly submitAmount: string;
};

export function isYieldStablecoinSymbol(tokenSymbol: string): boolean {
  return STABLECOIN_SYMBOLS.has(tokenSymbol.trim().toUpperCase());
}

export function isYieldUsdInputSupported(tokenSymbol: string): boolean {
  const upper = tokenSymbol.trim().toUpperCase();

  return SOL_SYMBOLS.has(upper) || STABLECOIN_SYMBOLS.has(upper);
}

export function sanitizeUsdDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIndex = cleaned.indexOf('.');

  if (dotIndex === -1) {
    return cleaned.slice(0, 10);
  }

  const whole = cleaned.slice(0, dotIndex).slice(0, 10);

  const fraction = cleaned
    .slice(dotIndex + 1)
    .replace(/\./g, '')
    .slice(0, 2);

  return `${whole}.${fraction}`;
}

export function resolveYieldTokenUsdPrice(
  tokenSymbol: string,
  solPriceUsd: number | null,
): number | null {
  const upper = tokenSymbol.trim().toUpperCase();

  if (STABLECOIN_SYMBOLS.has(upper)) {
    return 1;
  }

  if (SOL_SYMBOLS.has(upper)) {
    return solPriceUsd !== null && Number.isFinite(solPriceUsd) && solPriceUsd > 0
      ? solPriceUsd
      : null;
  }

  return null;
}

export function convertUsdToYieldTokenAmount(
  usdInput: string,
  tokenUsdPrice: number | null,
  tokenSymbol: string,
): YieldUsdConversion | null {
  const trimmed = usdInput.trim();

  if (
    trimmed.length === 0 ||
    tokenUsdPrice === null ||
    !Number.isFinite(tokenUsdPrice) ||
    tokenUsdPrice <= 0
  ) {
    return null;
  }

  const usdValue = Number(trimmed);

  if (!Number.isFinite(usdValue) || usdValue <= 0) {
    return null;
  }

  const tokenAmount = usdValue / tokenUsdPrice;

  if (!Number.isFinite(tokenAmount) || tokenAmount <= 0) {
    return null;
  }

  const fractionDigits = isYieldStablecoinSymbol(tokenSymbol) ? 2 : tokenAmount < 1 ? 6 : 4;
  const fixed = tokenAmount.toFixed(fractionDigits);
  const trimmedZeros = fixed.replace(/\.?0+$/u, '');

  return {
    usdValue,
    tokenAmount,
    displayAmount: trimmedZeros.length > 0 ? trimmedZeros : '0',
    submitAmount: trimmedZeros.length > 0 ? trimmedZeros : fixed,
  };
}
