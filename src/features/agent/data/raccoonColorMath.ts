/** Hue (0–360) of a hex color for GPU tone-on-tone recoloring. */
export function hueOfHex(hex: string): number {
  const n = Number.parseInt(hex.replace('#', ''), 16);

  if (Number.isNaN(n)) return 0;

  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);

  if (mx === mn) return 0;

  const d = mx - mn;
  let h = 0;

  if (mx === r) h = ((g - b) / d) % 6;
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;

  return Math.round((((h * 60) % 360) + 360) % 360);
}

/** Saturation factor (0..1) of a hex color — grays desaturate to 0 instead of turning red. */
export function satOfHex(hex: string): number {
  const n = Number.parseInt(hex.replace('#', ''), 16);

  if (Number.isNaN(n)) return 1;

  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);

  if (mx === mn) return 0;

  const l = (mx + mn) / 2;

  return Math.min(1, (mx - mn) / (1 - Math.abs(2 * l - 1) || 1));
}
