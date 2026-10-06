import { StyleSheet } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';

export default function DiscoverScreen() {
  return (
    <AppScreen style={styles.content}>
      <AppText variant="title">Discover</AppText>
      <AppText color="textSecondary">Trending tokens and apps will appear here.</AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
});
