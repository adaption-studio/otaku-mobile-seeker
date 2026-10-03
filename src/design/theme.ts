/**
 * Design token entry point. Import tokens from here in components.
 * Web-only CSS custom properties are registered by the `global.css` side effect.
 */
import '@/global.css';

export { Colors, palette } from './foundations/colors';

export type { ThemeColor, ThemeName } from './foundations/colors';

export { Spacing } from './foundations/spacing';

export type { SpacingToken } from './foundations/spacing';

export { Radius } from './foundations/radius';

export type { RadiusToken } from './foundations/radius';

export { Fonts, FontFamily } from './foundations/fonts';

export type { FontToken } from './foundations/fonts';

export { TextPresets } from './foundations/typography';

export type { TextVariant } from './foundations/typography';

export { Motion } from './foundations/motion';
