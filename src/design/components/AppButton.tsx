import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';
import { useTheme } from '@/design/hooks/useTheme';

/**
 * - `primary`: brand fill, used for the main action.
 * - `secondary`: theme surface, used on standard app backgrounds.
 * - `inverse`: translucent cream on dark brand screens (e.g. onboarding).
 */
type AppButtonVariant = 'primary' | 'secondary' | 'inverse';

export type AppButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: AppButtonVariant;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function AppButton({
  label,
  variant = 'primary',
  loading = false,
  disabled,
  style,
  ...rest
}: AppButtonProps) {
  const theme = useTheme();
  const isDisabled = disabled || loading;

  const backgroundColor =
    variant === 'primary'
      ? theme.tint
      : variant === 'inverse'
        ? palette.creamTranslucent
        : theme.backgroundElement;

  const labelColor =
    variant === 'primary' ? palette.white : variant === 'inverse' ? palette.cream : theme.text;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      style={[styles.base, { backgroundColor, opacity: isDisabled ? 0.5 : 1 }, style]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <AppText variant="label" style={{ color: labelColor }}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
