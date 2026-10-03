import { Fonts } from './fonts';

/**
 * Text style presets. Each pairs a single-weight family with a size/line-height,
 * so text is rendered by choosing a preset rather than composing `fontWeight`.
 */
export const TextPresets = {
  displayLarge: { fontFamily: Fonts.displayBold, fontSize: 40, lineHeight: 44 },
  displayMedium: { fontFamily: Fonts.displaySemibold, fontSize: 28, lineHeight: 34 },
  title: { fontFamily: Fonts.semibold, fontSize: 28, lineHeight: 34 },
  subtitle: { fontFamily: Fonts.semibold, fontSize: 20, lineHeight: 26 },
  heading: { fontFamily: Fonts.semibold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: Fonts.regular, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: Fonts.medium, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: Fonts.regular, fontSize: 12, lineHeight: 16 },
  mono: { fontFamily: Fonts.mono, fontSize: 12, lineHeight: 16 },
} as const;

export type TextVariant = keyof typeof TextPresets;
