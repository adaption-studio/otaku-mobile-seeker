import { Colors, type ThemeName } from '@/design/foundations/colors';
import { useColorScheme } from '@/shared/hooks/useColorScheme';

/** Returns the semantic color map for the active color scheme. */
export function useTheme() {
  const scheme = useColorScheme();
  const name: ThemeName = scheme === 'dark' ? 'dark' : 'light';

  return Colors[name];
}
