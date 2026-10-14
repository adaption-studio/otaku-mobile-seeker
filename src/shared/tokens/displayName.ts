/**
 * The backend prices native SOL via its wrapped mint, so it can be labelled
 * "Wrapped SOL". Present that as just "SOL". Kept in an asset-free leaf module
 * so data-layer code can import it without pulling in icon `require()`s.
 */
export function normalizeTokenDisplayName(name: string): string {
  return name.trim().toLowerCase() === 'wrapped sol' ? 'SOL' : name;
}
