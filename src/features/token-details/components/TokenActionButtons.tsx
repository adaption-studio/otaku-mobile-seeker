import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LiquidGlassView } from 'react-native-liquid-glassmorphism';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';

type TokenActionButtonsProps = {
  onAskAi: () => void;
  onTrade: () => void;
};

export const TokenActionButtons = memo(function TokenActionButtons({
  onAskAi,
  onTrade,
}: TokenActionButtonsProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ask AI about token"
        onPress={onAskAi}
        style={({ pressed }) => [styles.askAiButton, pressed && styles.buttonPressed]}
      >
        <LiquidGlassView
          variant="clear"
          intensity={40}
          blurRadius={14}
          thickness={0}
          refraction={false}
          edgeReflectionStrength={0}
          rim={false}
          specular={false}
          borderRadius={33}
          tintColor="rgba(255, 255, 255, 0.10)"
          style={styles.askAiGlass}
        >
          <AppText
            style={styles.buttonText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            {t('tokenDetailsUi.askAi')}
          </AppText>
        </LiquidGlassView>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Trade token"
        onPress={onTrade}
        style={({ pressed }) => [styles.tradeButton, pressed && styles.buttonPressed]}
      >
        <AppText
          style={styles.buttonText}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
        >
          {t('tokenDetailsUi.trade')}
        </AppText>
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
  },
  askAiGlass: {
    width: '100%',
    height: 66,
    borderRadius: 33,
    paddingHorizontal: 14,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  tradeButton: {
    flex: 1,
    height: 66,
    borderRadius: 33,
    paddingHorizontal: 14,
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

