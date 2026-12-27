import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

const SWITCH_BUTTON_ASSET = require('@/assets/swap-send-screen/switch_button.svg');

interface SwapSwitchButtonProps {
  onPress: () => void;
}

export const SwapSwitchButton = memo(function SwapSwitchButton({
  onPress,
}: SwapSwitchButtonProps) {
  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Switch swap tokens"
        onPress={onPress}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Image
          source={SWITCH_BUTTON_ASSET}
          style={styles.image}
          contentFit="contain"
        />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -16,
    zIndex: 10,
  },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  image: {
    width: 44,
    height: 44,
  },
  pressed: {
    transform: [{ scale: 0.96 }],
  },
});
