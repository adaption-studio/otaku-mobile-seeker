import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

type TokenDescriptionCardProps = {
  description: string;
};

export const TokenDescriptionCard = memo(function TokenDescriptionCard({
  description,
}: TokenDescriptionCardProps) {
  const hasMultipleLines = description.includes('\n');
  const title = hasMultipleLines ? description.split('\n')[0] : 'Description';

  const body = hasMultipleLines
    ? description.split('\n').slice(1).join('\n')
    : description;

  return (
    <AppSquircle
      borderRadius={24}
      borderSmoothing={1}
      backgroundColor="#202020"
      borderWidth={1}
      borderColor="rgba(255, 255, 255, 0.06)"
      style={styles.card}
    >
      <View style={styles.content}>
        <AppText style={styles.title}>{title}</AppText>
        <AppText style={styles.body}>{body}</AppText>
      </View>
    </AppSquircle>
  );
});

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 19,
    marginBottom: 16,
    backgroundColor: '#202020',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 24,
  },
  content: {
    paddingHorizontal: 24,
    paddingVertical: 20,
    gap: 4,
  },
  title: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    lineHeight: 20,
    color: palette.white,
  },
  body: {
    fontFamily: Fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: 'rgba(255, 255, 255, 0.85)',
  },
});
