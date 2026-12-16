import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import {
  AndroidSoftInputModes,
  KeyboardController,
  useKeyboardContext,
} from 'react-native-keyboard-controller';

/**
 * Focus-scoped keyboard controller hook for the Chat screen.
 *
 * Switches Android's `softInputMode` to `SOFT_INPUT_ADJUST_RESIZE` only while
 * `ChatScreen` is focused (restoring the app default on blur) and exposes
 * Reanimated `height` / `progress` SharedValues that track interactive dismissal.
 */
export function useChatKeyboardAnimation() {
  useFocusEffect(
    useCallback(() => {
      KeyboardController.setInputMode(AndroidSoftInputModes.SOFT_INPUT_ADJUST_RESIZE);

      return () => {
        KeyboardController.setDefaultMode();
      };
    }, []),
  );

  return useKeyboardContext().reanimated;
}
