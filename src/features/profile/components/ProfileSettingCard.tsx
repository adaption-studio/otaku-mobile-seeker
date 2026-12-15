import type { ReactNode } from 'react';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

type ProfileSettingCardProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  onPress?: () => void;
};

export const ProfileSettingCard = memo(function ProfileSettingCard({
  title,
  subtitle,
  children,
  onPress,
}: ProfileSettingCardProps) {
  const content = (
    <AppSquircle
      borderRadius={22}
      borderSmoothing={1}
      backgroundColor="#202020"
      borderWidth={1}
      borderColor="rgba(255, 255, 255, 0.06)"
      style={styles.card}
    >
      <View style={styles.textColumn}>
        <AppText style={styles.title} numberOfLines={2}>
          {title}
        </AppText>
        <AppText style={styles.subtitle} numberOfLines={3}>
          {subtitle}
        </AppText>
      </View>

      <View style={styles.actionColumn}>{children}</View>
    </AppSquircle>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${subtitle}`}
        onPress={onPress}
        style={({ pressed }) => pressed && styles.pressed}
      >
        {content}
      </Pressable>
    );
  }

  return content;
});

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textColumn: {
    flex: 1,
    minWidth: 0,
    paddingRight: 12,
  },
  title: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.40)',
    marginTop: 4,
  },
  actionColumn: {
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.88,
  },
});
