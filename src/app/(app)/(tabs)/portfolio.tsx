import { StyleSheet } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';

export default function PortfolioScreen() {
  return (
    <AppScreen style={styles.content}>
      <AppText variant="title">Portfolio</AppText>
      <AppText color="textSecondary">Balances and activity will appear here.</AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
});
