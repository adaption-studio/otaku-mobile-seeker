import { Link } from 'expo-router';
import { StyleSheet } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';

export default function NotFoundScreen() {
  return (
    <AppScreen style={styles.content}>
      <AppText variant="title">Not found</AppText>
      <AppText color="textSecondary" align="center">
        This screen does not exist.
      </AppText>
      <Link href="/">
        <AppText variant="label" color="tint">
          Go home
        </AppText>
      </Link>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
});
