import { Link } from 'expo-router';
import { StyleSheet } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';

export default function ImportWalletScreen() {
  return (
    <AppScreen style={styles.content}>
      <AppText variant="title">Import wallet</AppText>
      <AppText color="textSecondary">Coming soon.</AppText>
      <Link href="/">
        <AppText variant="label" color="tint">
          Back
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
