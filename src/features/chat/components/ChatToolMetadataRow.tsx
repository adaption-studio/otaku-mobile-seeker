import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';

interface ChatToolMetadataRowProps {
  duration?: string;
}

export const ChatToolMetadataRow = memo(function ChatToolMetadataRow({
  duration,
}: ChatToolMetadataRowProps) {
  if (!duration) return null;

  return (
    <View style={styles.container}>
      <AppText style={styles.metaText}>{duration}</AppText>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  metaText: {
    color: '#939393',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
});
