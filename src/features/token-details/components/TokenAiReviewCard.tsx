import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

type TokenAiReviewCardProps = {
  reviewText: string;
};

export const TokenAiReviewCard = memo(function TokenAiReviewCard({
  reviewText,
}: TokenAiReviewCardProps) {
  // Split lines if provided with line breaks
  const lines = reviewText.split('\n');
  const title = lines[0] ?? 'Quick AI review';
  const body = lines.slice(1).join('\n') || reviewText;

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
    marginBottom: 12,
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
