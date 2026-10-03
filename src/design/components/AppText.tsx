import { Text, type TextProps } from 'react-native';

import { TextPresets, type TextVariant, type ThemeColor } from '@/design/theme';
import { useTheme } from '@/design/hooks/useTheme';

export type AppTextProps = TextProps & {
  variant?: TextVariant;
  color?: ThemeColor;
  align?: 'left' | 'center' | 'right';
};

/** Themed text primitive. Renders a typography preset; never set `fontWeight`. */
export function AppText({
  variant = 'body',
  color = 'text',
  align,
  style,
  ...rest
}: AppTextProps) {
  const theme = useTheme();

  return (
    <Text
      style={[{ color: theme[color], textAlign: align }, TextPresets[variant], style]}
      {...rest}
    />
  );
}
