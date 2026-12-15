import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';

interface PrivateSendRowProps {
  enabled?: boolean;
  onToggle?: () => void;
}

export const PrivateSendRow = memo(function PrivateSendRow({
  enabled = false,
}: PrivateSendRowProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <View style={styles.leftGroup}>
        <View style={[styles.checkbox, enabled && styles.checkboxActive]}>
          {enabled ? <View style={styles.checkboxInner} /> : null}
        </View>
        <AppText style={styles.label}>{t('sendUi.privateSend')}</AppText>
      </View>

      <View style={styles.soonBadge}>
        <AppText style={styles.soonText}>{t('sendUi.soon')}</AppText>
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
    marginTop: 14,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    borderColor: '#FF4245',
  },
  checkboxInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF4245',
  },
  label: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 18,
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
