/** Spacing scale. Use these instead of raw numbers in layout styles. */
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export type SpacingToken = keyof typeof Spacing;
