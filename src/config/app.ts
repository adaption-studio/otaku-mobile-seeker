import { palette } from '@/design/foundations/colors';

/**
 * Static application identity. Mirrors the native values in `app.json`
 * (name, slug, scheme, splash), which cannot import TypeScript.
 */
export const AppConfig = {
  name: 'Otaku',
  slug: 'otaku-finance',
  scheme: 'otakufinance',
  splash: {
    /** Must match `expo-splash-screen.imageWidth` in app.json. */
    imageWidth: 200,
    backgroundColor: palette.brandRed,
  },
  links: {
    terms: 'https://hellootaku.io/terms',
  },
} as const;
