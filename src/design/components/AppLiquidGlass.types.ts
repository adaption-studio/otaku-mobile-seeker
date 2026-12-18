import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export interface AppLiquidGlassProps {
  readonly borderRadius: number;
  readonly capsule?: boolean;
  readonly active?: boolean;
  readonly interactive?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly children?: ReactNode;
}
