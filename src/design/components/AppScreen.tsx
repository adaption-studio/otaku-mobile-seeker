import { SafeAreaView, type SafeAreaViewProps } from 'react-native-safe-area-context';

import { useTheme } from '@/design/hooks/useTheme';

export type AppScreenProps = SafeAreaViewProps & {
  /** Safe-area edges to inset. Defaults to top and bottom. */
  edges?: SafeAreaViewProps['edges'];
};

/** Root screen surface: themed background with safe-area insets. */
export function AppScreen({ edges = ['top', 'bottom'], style, ...rest }: AppScreenProps) {
  const theme = useTheme();

  return (
    <SafeAreaView
      edges={edges}
      style={[{ flex: 1, backgroundColor: theme.background }, style]}
      {...rest}
    />
  );
}
