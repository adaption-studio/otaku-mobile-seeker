import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';

interface ReceiveOptionRowProps {
  label: string;
}

export const ReceiveOptionRow = memo(function ReceiveOptionRow({
  label,
}: ReceiveOptionRowProps) {
  return (
    <View style={styles.container}>
      <AppText style={styles.label}>{label}</AppText>
      <View style={styles.soonBadge}>
        <AppText style={styles.soonText}>Soon</AppText>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 58,
    backgroundColor: '#202020',
    borderRadius: 100,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 20,
  },
  soonBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 100,
  },
  soonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
});
