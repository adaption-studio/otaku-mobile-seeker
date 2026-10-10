const BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isValidSolanaAddress(address: string): boolean {
  const trimmed = address.trim();

  // Allow Solana domain names (e.g. .sol)
  if (trimmed.endsWith('.sol')) {
    return trimmed.length >= 5;
  }

  return BASE58_REGEX.test(trimmed);
}

export function formatShortAddress(address: string): string {
  const trimmed = address.trim();

  if (trimmed.length <= 10) {
    return trimmed;
  }

  return `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}`;
}
