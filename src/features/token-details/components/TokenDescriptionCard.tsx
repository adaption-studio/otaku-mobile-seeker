import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

const COLLAPSED_LINE_LIMIT = 3;

const TRUNCATE_CHAR_THRESHOLD = 135;

type TokenDescriptionCardProps = {
  description: string;
};

export const TokenDescriptionCard = memo(function TokenDescriptionCard({
  description,
}: TokenDescriptionCardProps) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [description]);

  const trimmed = description.trim();
  const hasExplicitHeading = /^description\s*\n/iu.test(trimmed);
  const body = hasExplicitHeading ? trimmed.replace(/^description\s*\n+/iu, '').trim() : trimmed;
  const shouldTruncate = body.length > TRUNCATE_CHAR_THRESHOLD || body.includes('\n');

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
        <AppText style={styles.title}>Description</AppText>
        <AppText
          style={styles.body}
          numberOfLines={!expanded && shouldTruncate ? COLLAPSED_LINE_LIMIT : undefined}
        >
          {body}
        </AppText>
        {shouldTruncate ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={expanded ? 'See less description' : 'See more description'}
            onPress={() => setExpanded((prev) => !prev)}
            hitSlop={8}
            style={({ pressed }) => [styles.toggleButton, pressed && styles.togglePressed]}
          >
            <AppText style={styles.toggleText}>{expanded ? 'See less' : 'See more'}</AppText>
          </Pressable>
        ) : null}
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
    gap: 6,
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
  toggleButton: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  togglePressed: {
    opacity: 0.7,
  },
  toggleText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13.5,
    lineHeight: 18,
    color: palette.white,
  },
});
