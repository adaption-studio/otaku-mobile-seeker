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
    background: '#FFFFFF',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    border: '#E4E4E7',
    text: '#000000',
    textSecondary: '#60646C',
    tint: palette.brandRed,
    danger: '#E5484D',
    success: '#30A46C',
  },
  dark: {
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    border: '#2E3135',
    text: '#FFFFFF',
    textSecondary: '#B0B4BA',
    tint: palette.brandRed,
    danger: '#FF6369',
    success: '#3DD68C',
  },
} as const;

export type ThemeName = keyof typeof Colors;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
