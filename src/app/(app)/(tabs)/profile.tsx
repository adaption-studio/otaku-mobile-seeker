import { StyleSheet } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';

export default function ProfileScreen() {
  return (
    <AppScreen style={styles.content}>
      <AppText variant="title">Profile</AppText>
      <AppText color="textSecondary">Your account and settings will live here.</AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
});
