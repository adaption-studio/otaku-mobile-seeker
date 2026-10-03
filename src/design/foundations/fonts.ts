import { Platform } from 'react-native';

/**
 * The only place runtime font family names are declared.
 *
 * Faces are embedded natively by the `expo-font` config plugin in `app.json`, so
 * a family name is the font file name (Android) and the PostScript name (iOS).
 * The files are named after their PostScript names, so both platforms resolve
 * the same identifier without `Platform.select`.
 *
 * Each face is a single weight: never pair these with `fontWeight`, which would
 * trigger synthetic bolding. Pick the face through its token instead.
 */
export const FontFamily = {
  onestRegular: 'Onest-Regular',
  onestMedium: 'Onest-Medium',
  onestSemiBold: 'Onest-SemiBold',
  onestBold: 'Onest-Bold',
  rubikRegular: 'Rubik-Regular',
  rubikMedium: 'Rubik-Medium',
  rubikSemiBold: 'Rubik-SemiBold',
  rubikBold: 'Rubik-Bold',
} as const;

/**
 * Semantic family tokens. Prefer these over raw `FontFamily` values so the face
 * behind a role can change in one place.
 */
export const Fonts = {
  regular: FontFamily.onestRegular,
  medium: FontFamily.onestMedium,
  semibold: FontFamily.onestSemiBold,
  bold: FontFamily.onestBold,
  /** Numeric/display: balances, prices, large figures. */
  displayRegular: FontFamily.rubikRegular,
  displayMedium: FontFamily.rubikMedium,
  displaySemibold: FontFamily.rubikSemiBold,
  displayBold: FontFamily.rubikBold,
  /** System mono for code/addresses; not a brand face. */
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) ?? 'monospace',
} as const;

export type FontToken = keyof typeof Fonts;
