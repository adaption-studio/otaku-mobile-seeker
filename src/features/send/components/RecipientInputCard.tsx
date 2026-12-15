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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Paste address from clipboard"
          onPress={handlePaste}
          style={({ pressed }) => [styles.pasteButton, pressed && styles.pressed]}
        >
          <AppText style={styles.pasteText}>{t('sendUi.paste')}</AppText>
        </Pressable>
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
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 14,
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
    lineHeight: 18,
    padding: 0,
  },
  pasteButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  pasteText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.7,
  },
});
