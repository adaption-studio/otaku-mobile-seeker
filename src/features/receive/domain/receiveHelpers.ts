/**
 * Formats a Solana address for the Receive screen display.
 * Matches Figma node 447:2478 layout (e.g. 'Jut4f5TvhzbD...Hj4').
 */
export function formatReceiveAddress(address: string): string {
  if (!address || address.length < 16) {
    return address || '';
  }

  const prefix = address.slice(0, 12);
  const suffix = address.slice(-3);

  return `${prefix}...${suffix}`;
}
