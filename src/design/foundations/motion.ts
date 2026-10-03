import { Easing } from 'react-native-reanimated';

/** Shared motion tokens so timing is consistent and easy to tune. */
export const Motion = {
  duration: {
    fast: 150,
    base: 250,
    slow: 400,
    splash: 480,
  },
  easing: {
    standard: Easing.out(Easing.cubic),
    emphasized: Easing.elastic(0.7),
  },
} as const;
