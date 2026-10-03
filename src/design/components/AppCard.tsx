import { View, type ViewProps } from 'react-native';

import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';
import { useTheme } from '@/design/hooks/useTheme';

/** Elevated surface primitive for grouped content. */
export function AppCard({ style, ...rest }: ViewProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        {
          backgroundColor: theme.backgroundElement,
          borderRadius: Radius.lg,
          padding: Spacing.four,
        },
        style,
      ]}
      {...rest}
    />
  );
}
