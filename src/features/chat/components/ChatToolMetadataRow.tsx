import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';

interface ChatToolMetadataRowProps {
  duration?: string;
  copyText?: string;
}

export const ChatToolMetadataRow = memo(function ChatToolMetadataRow({
  duration,
  copyText,
}: ChatToolMetadataRowProps) {
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(() => {
    const clean = copyText?.trim();

    if (!clean) {
      return;
    }

    void Clipboard.setStringAsync(clean).then(() => {
      setCopied(true);

      if (resetTimerRef.current !== null) {
        clearTimeout(resetTimerRef.current);
      }

      resetTimerRef.current = setTimeout(() => {
        setCopied(false);
        resetTimerRef.current = null;
      }, 1800);
    });
  }, [copyText]);

  const hasCopy = Boolean(copyText && copyText.trim().length > 0);

  if (!duration && !hasCopy) {
    return null;
  }

  return (
    <View style={styles.container}>
      {duration ? <AppText style={styles.metaText}>{duration}</AppText> : null}

      {hasCopy ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copied ? 'Copied reply' : 'Copy reply'}
          hitSlop={10}
          onPress={handleCopy}
          style={({ pressed }) => [
            styles.copyButton,
            copied && styles.copyButtonCopied,
            pressed && styles.copyButtonPressed,
          ]}
        >
          <Ionicons
            name={copied ? 'checkmark' : 'copy-outline'}
            size={13}
            color={copied ? '#30D158' : 'rgba(255, 255, 255, 0.58)'}
          />
          <AppText style={[styles.copyLabel, copied && styles.copyLabelCopied]}>
            {copied ? 'Copied' : 'Copy'}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    marginBottom: 4,
  },
  metaText: {
    color: '#939393',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 28,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  copyButtonCopied: {
    backgroundColor: 'rgba(48, 209, 88, 0.12)',
    borderColor: 'rgba(48, 209, 88, 0.24)',
  },
  copyButtonPressed: {
    transform: [{ scale: 0.96 }],
  },
  copyLabel: {
    color: 'rgba(255, 255, 255, 0.65)',
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 14,
  },
  copyLabelCopied: {
    color: '#30D158',
  },
});
