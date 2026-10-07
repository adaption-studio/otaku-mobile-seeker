/**
 * Color tokens.
 *
 * `palette` holds raw brand values (used by config/prebuild-facing code).
 * `Colors` holds semantic, theme-aware keys. UI code must read semantic keys
 * through `useTheme()` — never the palette directly.
 */
export const palette = {
  brandRed: '#FF383C',
  brandRedAlt: '#FF4245',
  cream: '#FFFAF2',
  /** Warm sand used by onboarding titles/labels. */
  sand: '#EDDEC7',
  creamTranslucent: 'rgba(255, 250, 242, 0.05)',
  creamSoft: 'rgba(255, 250, 242, 0.25)',
  creamFaint: 'rgba(255, 250, 242, 0.10)',
  ink: '#1A1A1A',
  success: '#3DD68C',
  warning: '#FFCC00',
  white: '#FFFFFF',
  black: '#000000',
  dotEmpty: '#333333',
  dotBorder: '#555555',
  surfaceElevated: '#2A2A2A',
  overlay: 'rgba(0, 0, 0, 0.5)',
  warningSoft: 'rgba(255, 190, 63, 0.1)',
  pinMuted: '#8A8A8A',
} as const;

export const Colors = {
  light: {
    background: '#1A1A1A',
    backgroundElement: 'rgba(255, 255, 255, 0.03)',
    backgroundSelected: 'rgba(255, 255, 255, 0.08)',
    border: 'rgba(255, 255, 255, 0.08)',
    text: '#FFFFFF',
    textSecondary: 'rgba(255, 255, 255, 0.40)',
    tint: palette.brandRed,
    danger: '#FF4B4B',
    success: '#27C840',
  },
  dark: {
    background: '#1A1A1A',
    backgroundElement: 'rgba(255, 255, 255, 0.03)',
    backgroundSelected: 'rgba(255, 255, 255, 0.08)',
    border: 'rgba(255, 255, 255, 0.08)',
    text: '#FFFFFF',
    textSecondary: 'rgba(255, 255, 255, 0.40)',
    tint: palette.brandRed,
    danger: '#FF4B4B',
    success: '#27C840',
  },
} as const;

export type ThemeName = keyof typeof Colors;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
