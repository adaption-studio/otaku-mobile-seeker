import * as Clipboard from 'expo-clipboard';
import { memo, useCallback } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';

interface RecipientInputCardProps {
  value: string;
  onChangeText: (text: string) => void;
}

const ACTION_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 } as const;

export const RecipientInputCard = memo(function RecipientInputCard({
  value,
  onChangeText,
}: RecipientInputCardProps) {
  const { t } = useTranslation();

  const handlePaste = useCallback(async () => {
    try {
      const text = await Clipboard.getStringAsync();

      if (text) {
        onChangeText(text.trim());
      }
    } catch (err: unknown) {
      console.error(
        '[RecipientInputCard] Failed to paste address from clipboard:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }, [onChangeText]);

  const handleClear = useCallback(() => {
    onChangeText('');
  }, [onChangeText]);

  return (
    <View style={styles.container}>
      <View style={styles.inputRow}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={t('sendUi.recipientPlaceholder')}
          placeholderTextColor="rgba(255, 255, 255, 0.35)"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.textInput}
        />
        {value.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear recipient address"
            hitSlop={ACTION_HIT_SLOP}
            onPress={handleClear}
            style={({ pressed }) => [styles.pasteButton, pressed && styles.pressed]}
          >
            <AppText style={styles.pasteText}>Clear</AppText>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Paste address from clipboard"
            hitSlop={ACTION_HIT_SLOP}
            onPress={handlePaste}
            style={({ pressed }) => [styles.pasteButton, pressed && styles.pressed]}
          >
            <AppText style={styles.pasteText}>{t('sendUi.paste')}</AppText>
          </Pressable>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: '#202020',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 3,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  textInput: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 20,
    paddingLeft: 4,
    paddingVertical: 0,
  },
  pasteButton: {
    minHeight: 36,
    minWidth: 62,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pasteText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
