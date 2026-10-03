import { StyleSheet } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';

export default function SettingsScreen() {
  return (
    <AppScreen style={styles.content}>
      <AppText variant="title">Settings</AppText>
      <AppText color="textSecondary">Preferences and security will live here.</AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
});
