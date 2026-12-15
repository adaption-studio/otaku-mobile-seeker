import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';

type AgentActionButtonsProps = {
  onFund: () => void;
  onWithdraw: () => void;
  onDelete: () => void;
};

export const AgentActionButtons = memo(function AgentActionButtons({
  onFund,
  onWithdraw,
  onDelete,
}: AgentActionButtonsProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      {/* Fund Button (Figma node 447:2584) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fund agent"
        onPress={onFund}
        style={({ pressed }) => [styles.pillButton, pressed && styles.pressed]}
      >
        <Ionicons name="arrow-down" size={18} color="#FFFFFF" />
        <AppText style={styles.buttonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {t('agentHeader.fund')}
        </AppText>
      </Pressable>

      {/* Withdraw Button (Figma node 447:2590) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Withdraw from agent"
        onPress={onWithdraw}
        style={({ pressed }) => [styles.pillButton, pressed && styles.pressed]}
      >
        <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
        <AppText style={styles.buttonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {t('agentHeader.withdraw')}
        </AppText>
      </Pressable>

      {/* Delete Agent Button (Figma node 447:2596) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Delete agent"
        onPress={onDelete}
        style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
      >
        <Ionicons name="trash-outline" size={20} color="#FF4B4B" />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    marginVertical: 12,
  },
  pillButton: {
    flex: 1,
    height: 48,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 75, 75, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 75, 75, 0.20)',
  },
  buttonText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.7,
  },
});
