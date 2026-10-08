import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

type TokenActionButtonsProps = {
  onAskAi: () => void;
  onTrade: () => void;
};

export const TokenActionButtons = memo(function TokenActionButtons({
  onAskAi,
  onTrade,
}: TokenActionButtonsProps) {
  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ask AI about token"
        onPress={onAskAi}
        style={({ pressed }) => [styles.askAiButton, pressed && styles.buttonPressed]}
      >
        <AppText style={styles.buttonText}>Ask AI</AppText>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Trade token"
        onPress={onTrade}
        style={({ pressed }) => [styles.tradeButton, pressed && styles.buttonPressed]}
      >
        <AppText style={styles.buttonText}>Trade</AppText>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 19,
  },
  askAiButton: {
    flex: 1,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#252525',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tradeButton: {
    flex: 1,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#FF4245',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  buttonText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 22,
    lineHeight: 28,
    color: palette.white,
  },
});
