import { StyleSheet } from 'react-native';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';

export default function AiScreen() {
  return (
    <AppScreen style={styles.content}>
      <AppText variant="title">AI</AppText>
      <AppText color="textSecondary">Ask the Otaku agent anything.</AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
});
