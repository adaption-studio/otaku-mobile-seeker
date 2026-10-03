import { StyleSheet } from 'react-native';

import { AppConfig } from '@/config/app';
import { AnimatedBrandMark } from '@/design/brand/BrandSplash';
import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';

export default function HomeScreen() {
  return (
    <AppScreen style={styles.content}>
      <AnimatedBrandMark />
      <AppText variant="title">{AppConfig.name}</AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
  },
});
