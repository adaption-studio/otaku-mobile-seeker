import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { palette } from '@/design/foundations/colors';

export default function TabsIndex() {
  return (
    <View style={styles.backdrop}>
      <Redirect href="/(app)/(tabs)/portfolio" />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: palette.ink,
  },
});
